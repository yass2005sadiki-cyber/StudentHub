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
        for (const path of ['auth/me', 'grades', 'absences', 'timetable']) {
            const response = await fetch(base + path, { headers: { Authorization: 'Bearer ' + token } });
            assert.equal(response.status, 200, path);
            const { data, count } = await response.json();
            assert.ok(!JSON.stringify(data).includes('password_hash'));
            if (path === 'auth/me') assert.ok(data.id === student.id && Array.isArray(data.modules));
            console.log(path, response.status, count ?? '');
        }
    }
});
