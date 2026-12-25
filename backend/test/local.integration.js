// Lecture seule. Les JWT signés ici sont valables uniquement sur le serveur éphémère.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const random = () => require('node:crypto').randomBytes(32).toString('hex');
process.env.JWT_SECRET = random();
const app = require('../server');
const pool = require('../config/mysql');
const { driver } = require('../config/neo4j');
const jwt = require('jsonwebtoken');

test('Bases locales StudentHub', async t => {
    t.after(async () => { await pool.end(); await driver.close(); });
    const mongo = require('../config/mongodb');
    t.after(() => mongo.closeMongoDB());
    await mongo.connectMongoDB();
    const [students] = await pool.query('SELECT id, email FROM students ORDER BY id LIMIT 2');
    assert.equal(students.length, 2);
    const server = app.listen(0, '127.0.0.1');
    t.after(() => server.close());
    await require('node:events').once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api/';
    for (const student of students) {
        const token = jwt.sign({ sub: student.id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: 60 });
        const login = await fetch(base + 'auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: student.email, password: random() })
        });
        assert.equal(login.status, 401);
        const [enrollments] = await pool.execute(
            'SELECT id, module_id FROM enrollments WHERE student_id = CAST(? AS SIGNED)', [student.id]
        );
        for (const path of ['auth/me', 'grades', 'absences', 'timetable', 'announcements', 'notifications', 'neo4j/students/graph']) {
            const response = await fetch(base + path, { headers: { Authorization: 'Bearer ' + token } });
            assert.equal(response.status, 200, path);
            const { data, count } = await response.json();
            assert.ok(!JSON.stringify(data).includes('password_hash'));
            if (path === 'auth/me') assert.ok(data.id === student.id && Array.isArray(data.modules));
            if (path === 'grades' || path === 'absences') {
                assert.ok(data.every(row => enrollments.some(e => e.id === row.enrollment_id)));
            }
            if (path === 'timetable') {
                assert.ok(data.every(row => enrollments.some(e => e.module_id === row.module_id)));
            }
            if (path === 'announcements' && count) {
                const detail = await fetch(base + path + '/' + data[0]._id, {
                    headers: { Authorization: 'Bearer ' + token }
                });
                assert.equal(detail.status, 200);
                assert.equal((await detail.json()).data.active, true);
            }
            if (path.startsWith('neo4j')) {
                assert.ok(data.every(row => typeof row.related.id === 'string' && !('email' in row.related)));
                console.log(data.map(row => row.relationship));
            }
            console.log(path, response.status, count ?? '');
        }
    }
});
