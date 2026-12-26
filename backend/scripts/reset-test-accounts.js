const bcrypt = require('bcryptjs');
const accounts = [
    ['students', 'student', '1', 'Etudiant Test 1', 'etudiant1@test.ma', 'STU001'],
    ['students', 'student', '2', 'Etudiant Test 2', 'etudiant2@test.ma', 'STU002'],
    ['teachers', 'teacher', '1', 'Ahmed Benali', 'ahmed@studenthub.ma'],
    ['teachers', 'teacher', '2', 'Sara Alaoui', 'sara@studenthub.ma'],
    ['administrators', 'admin', '1', 'Administrateur test', 'admin@studenthub.test']
];

async function reset(db, password) {
    if (typeof password !== 'string' || password.trim().length < 12 || Buffer.byteLength(password) > 72) {
        throw new Error('Longueur invalide');
    }
    const hashes = await Promise.all(accounts.map(() => bcrypt.hash(password, 12)));
    await db.beginTransaction();
    try {
        for (const [table, , id, name, email, code] of accounts) {
            const [rows] = await db.execute(
                'SELECT id,full_name,email' + (code ? ',student_code' : '') +
                ' FROM ' + table + ' WHERE id=? FOR UPDATE', [id]);
            const a = rows[0];
            if (rows.length !== 1 || String(a.id) !== id || a.full_name !== name ||
                a.email !== email || a.student_code !== code) throw new Error('Identité inattendue');
        }
        for (const [i, [table, , id, , email]] of accounts.entries()) {
            const [result] = await db.execute('UPDATE ' + table +
                ' SET password_hash=? WHERE id=? AND email=?', [hashes[i], id, email]);
            if (result.affectedRows !== 1) throw new Error('Écriture inattendue');
            const [[row]] = await db.execute('SELECT password_hash FROM ' + table + ' WHERE id=?', [id]);
            if (row.password_hash !== hashes[i] || bcrypt.getRounds(row.password_hash) !== 12 ||
                !await bcrypt.compare(password, row.password_hash)) throw new Error('Échec du contrôle');
        }
        await db.commit();
    } catch (error) {
        await db.rollback();
        throw error;
    }
}

async function verify(app, password) {
    const server = app.listen(0, '127.0.0.1');
    try {
        await require('node:events').once(server, 'listening');
        const url = 'http://127.0.0.1:' + server.address().port + '/api/auth/';
        for (const [, role, id, , email] of accounts) {
            const login = await fetch(url + 'login', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, role })
            });
            const auth = await login.json();
            if (login.status !== 200 || auth.role !== role || !auth.token) throw new Error('Login');
            const me = await fetch(url + 'me', { headers: { Authorization: 'Bearer ' + auth.token } });
            const profile = await me.json();
            if (me.status !== 200 || profile.data.email !== email || String(profile.data.id) !== id ||
                (role !== 'student' && profile.role !== role)) throw new Error('Profil');
            console.log(role, id, 'login 200, me 200');
        }
    } finally { server.close(); }
}

async function main() {
    if (process.argv.length !== 3 || !['--apply', '--verify'].includes(process.argv[2]) || process.stdin.isTTY) {
        throw new Error('Utiliser une entrée protégée');
    }
    require('dotenv').config({ quiet: true });
    const env = process.env;
    if (env.MYSQL_DATABASE !== 'studenthub' || !['localhost','127.0.0.1'].includes(env.MYSQL_HOST) ||
        env.MYSQL_PORT !== '3307' || env.NODE_ENV === 'production') throw new Error('Cible non locale');
    env.JWT_SECRET = require('node:crypto').randomBytes(48).toString('hex');
    const app = require('../server');
    const pool = require('../config/mysql');
    try {
        process.stdin.setEncoding('utf8');
        let input = '';
        for await (const part of process.stdin) input += part;
        const password = input.replace(/\r?\n$/, '');
        if (process.argv[2] === '--apply') {
            const db = await pool.getConnection();
            try { await reset(db, password); } finally { db.release(); }
            console.log('COMMIT terminé');
        }
        await verify(app, password);
    } finally {
        await pool.end();
        await require('../config/neo4j').driver.close();
    }
}

if (require.main === module) main().catch(() => {
    console.error('Échec de la procédure. Vérifier le dernier état confirmé avant toute relance.');
    process.exitCode = 1;
});
module.exports = { reset };
