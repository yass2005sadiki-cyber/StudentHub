const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reset } = require('../scripts/reset-test-accounts');
const secret = () => require('node:crypto').randomBytes(24).toString('hex');

test('Refus avant transaction des longueurs invalides', async () => {
    for (const value of [secret().slice(0,11), 'é'.repeat(37)]) {
        await assert.rejects(reset({}, value), /Longueur/);
    }
});

for (const fail of ['identity','write','none']) {
    test('Transaction simulée ' + fail, async () => {
        const rows = [
            ['Etudiant Test 1','etudiant1@test.ma','STU001'],
            ['Etudiant Test 2','etudiant2@test.ma','STU002'],
            ['Ahmed Benali','ahmed@studenthub.ma'],
            ['Sara Alaoui','sara@studenthub.ma'],
            ['Administrateur test','admin@studenthub.test']
        ];
        let locks = 0, state;
        const saved = [];
        const db = {
            beginTransaction() { state = 'begin'; },
            commit() { state = 'commit'; },
            rollback() { state = 'rollback'; },
            execute(sql, params) {
                if (sql.endsWith('FOR UPDATE')) {
                    const [full_name,email,student_code] = rows[locks++];
                    return [[{ id: params[0], full_name, student_code,
                        email: locks === 5 && fail === 'identity' ? '' : email }]];
                }
                if (sql.startsWith('UPDATE')) {
                    assert.equal(locks,5);
                    saved.push(params[0]);
                    return [{ affectedRows: fail === 'write' && saved.length === 2 ? 0 : 1 }];
                }
                return [[{ password_hash: saved.at(-1) }]];
            }
        };
        if (fail === 'none') await reset(db, secret());
        else await assert.rejects(reset(db, secret()), fail === 'identity' ? /Identité/ : /Écriture/);
        assert.equal(state, fail === 'none' ? 'commit' : 'rollback');
        assert.equal(new Set(saved).size, { identity:0, write:2, none:5 }[fail]);
    });
}
