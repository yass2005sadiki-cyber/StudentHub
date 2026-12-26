const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
const app = require('../server');
const pool = require('../config/mysql');
const credentials = require('dotenv').parse(require('fs').readFileSync('.env.staff'));

test('Profils et droits du personnel en lecture seule', async t => {
    const server = app.listen(0, '127.0.0.1');
    t.after(async () => { server.close(); await pool.end(); });
    await require('node:events').once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api/';
    for (const prefix of ['TEACHER_1', 'TEACHER_2', 'ADMIN']) {
        const role = prefix === 'ADMIN' ? 'admin' : 'teacher';
        const login = await fetch(base + 'auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role, email: credentials[prefix + '_EMAIL'], password: credentials[prefix + '_PASSWORD'] })
        });
        assert.equal(login.status, 200);
        const account = await login.json();
        assert.ok(!JSON.stringify(account).includes('password_hash'));
        const get = async (path, status = 200) => {
            const response = await fetch(base + path, { headers: { Authorization: 'Bearer ' + account.token } });
            assert.equal(response.status, status, path);
            const result = await response.json();
            assert.ok(!JSON.stringify(result).includes('password_hash'));
            return result;
        };
        const me = await get('auth/me');
        assert.equal(me.role, role);
        await get('grades', 403);
        await get('notifications', 403);
        const modules = (await get('staff/modules')).data;
        const enrolled = (await get('staff/enrollments')).data;
        if (role === 'teacher') {
            assert.ok(modules.every(m => m.teacher_id === me.data.id));
            assert.ok(enrolled.every(e => modules.some(m => m.id === e.module_id)));
        }
        for (const path of ['grades', 'absences']) {
            const rows = (await get('staff/' + path)).data;
            assert.ok(rows.every(row => enrolled.some(e => e.id === row.enrollment_id)));
        }
        await get('staff/timetable');
        for (const path of ['students', 'programs', 'teachers']) {
            await get('staff/' + path, role === 'admin' ? 200 : 403);
        }
        console.log(prefix, 'OK', modules.length, 'modules', enrolled.length, 'inscriptions');
    }
});
