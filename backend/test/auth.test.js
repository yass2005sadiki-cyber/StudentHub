const { test } = require('node:test');
const assert = require('node:assert/strict');
const random = () => require('node:crypto').randomBytes(32).toString('hex');
process.env.JWT_SECRET = random();
process.env.JWT_EXPIRES_IN = '24h';
process.env.NEO4J_URI = 'bolt://localhost';
process.env.MONGO_HOST = 'localhost';
process.env.MONGO_PORT = '27018';
process.env.NEO4J_USER = process.env.NEO4J_PASSWORD = random();
const jwt = require('jsonwebtoken');
const mongo = require('../config/mongodb');
const app = require('../server');
const pool = require('../config/mysql');

test('HTTP login, isolation, erreurs et quota', async t => {
    const password = random();
    const student = { id: '1', email: 'test@example.org' };
    const hash = await require('bcryptjs').hash(password, 4);
    t.mock.method(pool, 'execute', async (sql, args) => {
        if (sql.includes('password_hash')) {
            return [args[0] === student.email ? [{ ...student, password_hash: hash }] : []];
        }
        if (sql.includes('FROM students')) return [[student]];
        return [[]];
    });
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await require('node:events').once(server, 'listening');
    async function request(path, status, token, body, method) {
        const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
            method: method || (body ? 'POST' : 'GET'),
            headers: { 'Content-Type': 'application/json', Authorization: token ? 'Bearer ' + token : '' },
            body: JSON.stringify(body)
        });
        assert.equal(response.status, status, path);
        const json = await response.json();
        assert.ok(!JSON.stringify(json).includes('password_hash'));
        return json;
    }
    const login = (status, body) => request('auth/login', status, null, body);
    const { email } = student;
    await login(400, { email: {}, password });
    await login(400, { email, password: 'é'.repeat(37) });
    await login(401, { email, password: random() });
    await login(401, { email: 'unknown@example.org', password });
    const { token } = await login(200, { email, password });
    await request('auth/me', 200, token);
    await request('students/1', 200, token);
    await request('students/2', 403, token);
    await request('students/x', 400, token);
    await request('students', 403, token);
    await request('unknown', 404);
    for (const path of ['auth/me', 'students', 'grades', 'absences', 'timetable', 'notifications', 'announcements', 'neo4j/students/graph']) {
        await request(path, 401);
    }
    await request('auth/me', 403, jwt.sign({ sub: '1', role: 'other' }, process.env.JWT_SECRET, { expiresIn: 60 }));
    const claims = { sub: '1', role: 'student' };
    for (const options of [{}, { expiresIn: -1 }, { expiresIn: 60, algorithm: 'HS384' }]) {
        await request('auth/me', 401, jwt.sign(claims, process.env.JWT_SECRET, options));
    }
    await request('auth/me', 401, jwt.sign(claims, random(), { expiresIn: 60 }));
    for (let i = 0; i < 5; i++) await login(400, {});
    await login(429, {});
    const id = new (require('mongodb').ObjectId)().toString();
    t.mock.method(mongo, 'getMongoDB', () => ({ collection: () => ({
        findOne: async () => null,
        findOneAndUpdate: async (filter, update) => {
            assert.equal(filter.studentId, '1');
            return String(filter._id) === id ? update.$set : null;
        }
    }) }));
    await request('announcements/x', 400, token);
    await request('announcements/' + id, 404, token);
    await request('announcements', 403, token, {});
    await request('notifications?read=yes', 400, token);
    const patch = (key, status, read) => request('notifications/' + key + '/read', status, token, { read }, 'PATCH');
    await patch(id, 400, { $ne: null });
    await patch(new (require('mongodb').ObjectId)(), 404, true);
    for (const read of [true, false]) assert.equal((await patch(id, 200, read)).data.read, read);
    await request('staff/modules', 403, token);
    const staffToken = role => jwt.sign({ sub: '1', role }, process.env.JWT_SECRET, { expiresIn: 60 });
    const teacher = staffToken('teacher');
    const admin = staffToken('admin');
    pool.execute.mock.mockImplementation(async (sql, values) => {
        if (sql.startsWith('SELECT')) return [[student]];
        if (sql.includes('grades')) {
            assert.ok(sql.includes('m.teacher_id=CAST(? AS SIGNED)'));
            if (values.at(-1) === '9') return [{ affectedRows: 0 }];
        }
        return [{ affectedRows: 1, insertId: 3 }];
    });
    await request('staff/students', 403, teacher, {});
    await request('staff/grades', 400, teacher, { enrollment_id: '1', grade: {} });
    await request('staff/grades', 201, teacher, { enrollment_id: '1', grade: '15.50' });
    await request('staff/grades', 404, teacher, { enrollment_id: '9', grade: '15.50' });
    await request('staff/grades/1', 400, teacher, { enrollment_id: '2' }, 'PATCH');
    await request('staff/grades/1', 200, teacher, { grade: '12' }, 'PATCH');
    await request('staff/programs', 201, admin, { name: 'Test' });
    await request('staff/teachers/1', 400, admin, { password_hash: 'x' }, 'PATCH');
    pool.execute.mock.mockImplementation(async () => { throw new Error(); });
    for (const path of ['auth/me', 'grades', 'absences', 'timetable', 'notifications', 'announcements', 'neo4j/students/graph']) {
        await request(path, 500, token);
    }
});
