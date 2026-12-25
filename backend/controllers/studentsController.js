const pool = require('../config/mysql');
const { deny } = require('../middleware/authMiddleware');

async function getStudentById(req, res) {
    const { id } = req.params;
    if (id !== undefined) {
        if (!/^[1-9]\d{0,18}$/.test(id)) {
            return res.status(400).json({ success: false, message: 'Identifiant invalide' });
        }
        if (id !== String(req.student.id)) return deny(req, res);
    }
    const [[program]] = await pool.execute(
        'SELECT id, name, description FROM programs WHERE id = CAST(? AS SIGNED)',
        [req.student.program_id ?? null]
    );
    const [modules] = await pool.execute(
        'SELECT m.id, m.name, m.code, e.academic_year FROM enrollments e ' +
        'JOIN modules m ON m.id = e.module_id WHERE e.student_id = CAST(? AS SIGNED) ' +
        'ORDER BY e.academic_year DESC, m.name', [req.student.id]
    );
    res.json({ success: true, data: { ...req.student, program: program || null, modules } });
}

module.exports = { getStudentById };
