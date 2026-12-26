const pool = require('../config/mysql');
const mongo = require('../config/mongodb');
const bcrypt = require('bcryptjs');
const { deny } = require('../middleware/authMiddleware');

const id = v => typeof v === 'string' && /^[1-9]\d{0,18}$/.test(v) && BigInt(v) <= 9223372036854775807n;
const text = max => v => typeof v === 'string' && v.trim() && v.length <= max;
const email = v => text(150)(v) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const date = v => text(10)(v) && /^\d{4}-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const time = v => text(8)(v) && /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(v);
const decimal = digits => v => typeof v === 'string' && new RegExp('^\\d{1,' + digits + '}(\\.\\d{1,2})?$').test(v);
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const account = { full_name: text(150), email };

// Les noms SQL viennent uniquement de cette liste.
const resources = new Map([
    ['students', { ...account, student_code: text(50), program_id: id, academic_year: text(20) }],
    ['teachers', account],
    ['programs', { name: text(100), description: text(4000) }],
    ['modules', { name: text(150), code: text(50), program_id: id, teacher_id: id }],
    ['timetable', { module_id: id, teacher_id: id, day_of_week: v => days.includes(v),
        start_time: time, end_time: time, room: text(50) }],
    ['grades', { enrollment_id: id, grade: decimal(3), evaluation_type: text(50), evaluation_date: date }],
    ['absences', { enrollment_id: id, absence_date: date, duration_hours: decimal(2),
        justification: text(4000), justified: v => typeof v === 'boolean' }]
]);
const optional = new Set(['description', 'evaluation_type', 'evaluation_date', 'justification', 'room']);
const invalid = res => res.status(400).json({ success: false, message: 'Champs invalides' });
const missing = res => res.status(404).json({ success: false, message: 'Ressource introuvable' });

async function list(req, res) {
    const { resource } = req.params;
    const teacher = req.role === 'teacher';
    const params = teacher ? [req.account.id] : [];
    let sql;
    if (resource === 'enrollments') {
        sql = 'SELECT a.id, a.module_id, a.academic_year, s.full_name, s.student_code FROM enrollments a ' +
            'JOIN students s ON s.id=a.student_id JOIN modules m ON m.id=a.module_id';
    } else {
        if (!resources.has(resource)) return missing(res);
        if (teacher && !['modules', 'timetable', 'grades', 'absences'].includes(resource)) return deny(req, res);
        const fields = Object.keys(resources.get(resource)).map(key => 'a.' + key);
        sql = `SELECT a.id, ${fields.join(', ')} FROM ${resource} a`;
        if (teacher && ['grades', 'absences'].includes(resource)) {
            sql += ' JOIN enrollments e ON e.id=a.enrollment_id JOIN modules m ON m.id=e.module_id';
        }
    }
    if (teacher) sql += (['modules', 'timetable'].includes(resource) ? ' WHERE a' : ' WHERE m') +
        '.teacher_id=CAST(? AS SIGNED)';
    const [data] = await pool.execute(sql + ' ORDER BY a.id', params);
    res.json({ success: true, count: data.length, data });
}

async function save(req, res) {
    const { resource, id: key } = req.params;
    const schema = resources.get(resource);
    if (!schema) return missing(res);
    const teacher = req.role === 'teacher';
    if (teacher && !['grades', 'absences'].includes(resource)) return deny(req, res);
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || (key && !id(key))) return invalid(res);
    const createAccount = !key && ['students', 'teachers'].includes(resource);
    const fields = Object.keys(body);
    if (!fields.length || fields.some(k => {
        if (createAccount && k === 'password') return typeof body[k] !== 'string' ||
            body[k].trim().length < 12 || Buffer.byteLength(body[k]) > 72;
        if (!Object.hasOwn(schema, k) || (key && k === 'enrollment_id')) return true;
        return !(optional.has(k) && body[k] === null) && !schema[k](body[k]);
    })) return invalid(res);
    if (!key && Object.keys(schema).some(k => !optional.has(k) && !fields.includes(k))) return invalid(res);
    if (resource === 'timetable' && (body.start_time || body.end_time) &&
        !(body.start_time && body.end_time && body.start_time < body.end_time)) return invalid(res);
    if (createAccount && !fields.includes('password')) return invalid(res);

    const values = fields.map(k => body[k]);
    if (createAccount) {
        const i = fields.indexOf('password');
        fields[i] = 'password_hash';
        values[i] = await bcrypt.hash(body.password, 12);
    }
    const columns = fields.join(', ');
    const placeholders = fields.map(() => '?').join(', ');
    const scope = ' JOIN modules m ON m.id=e.module_id WHERE m.teacher_id=CAST(? AS SIGNED)';
    let sql;
    if (key) {
        sql = `UPDATE ${resource} a SET ${fields.map(k => k + '=?').join(', ')} WHERE a.id=CAST(? AS SIGNED)`;
        values.push(key);
        if (teacher) {
            sql += ' AND EXISTS (SELECT 1 FROM enrollments e' + scope + ' AND e.id=a.enrollment_id)';
            values.push(req.account.id);
        }
    } else {
        sql = `INSERT INTO ${resource} (${columns}) `;
        if (teacher) {
            sql += `SELECT ${placeholders} FROM enrollments e` + scope + ' AND e.id=CAST(? AS SIGNED)';
            values.push(req.account.id, body.enrollment_id);
        } else sql += `VALUES (${placeholders})`;
    }
    try {
        const [result] = await pool.execute(sql, values);
        if (!result.affectedRows) return missing(res);
        res.status(key ? 200 : 201).json({ success: true, id: key || String(result.insertId) });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'Doublon' });
        if (error.code === 'ER_NO_REFERENCED_ROW_2') return invalid(res);
        throw error;
    }
}

async function publish(req, res) {
    const { title, content } = req.body || {};
    if (!text(150)(title) || !text(8000)(content)) return invalid(res);
    const result = await mongo.getMongoDB().collection('announcements')
        .insertOne({ title, content, active: true, createdAt: new Date() });
    res.status(201).json({ success: true, id: result.insertedId });
}

module.exports = { list, save, publish };
