const pool = require('../config/mysql');

const enrollment = `JOIN enrollments e ON e.id = a.enrollment_id
    JOIN modules m ON m.id = e.module_id
    WHERE e.student_id = CAST(? AS SIGNED)`;

async function grades(req, res) {
    const [data] = await pool.execute(`
        SELECT a.id, a.grade, a.evaluation_type, a.evaluation_date,
               e.id AS enrollment_id, e.academic_year, m.id AS module_id, m.name, m.code,
               ROUND(AVG(a.grade) OVER (PARTITION BY e.id), 2) AS arithmetic_mean
        FROM grades a ${enrollment}
        ORDER BY a.evaluation_date DESC, a.id DESC`, [req.student.id]);
    res.json({ success: true, count: data.length, data });
}

async function absences(req, res) {
    const [rows] = await pool.execute(`
        SELECT e.id AS enrollment_id, e.academic_year, m.id AS module_id, m.name, m.code,
               a.id, a.absence_date, a.duration_hours, a.justification, a.justified
        FROM absences a ${enrollment}
        ORDER BY a.absence_date DESC, a.id DESC`, [req.student.id]);

    const modules = new Map();
    for (const { enrollment_id, academic_year, module_id, name, code, ...absence } of rows) {
        if (!modules.has(enrollment_id)) {
            modules.set(enrollment_id, {
                enrollment_id, academic_year, module_id, name, code,
                known_hours: 0, missing_durations: 0, justified: 0, unjustified: 0, absences: []
            });
        }
        const group = modules.get(enrollment_id);
        group.absences.push(absence);
        if (absence.duration_hours == null) group.missing_durations++;
        else group.known_hours = Number((group.known_hours + Number(absence.duration_hours)).toFixed(2));
        if (absence.justified === 1) group.justified++;
        if (absence.justified === 0) group.unjustified++;
    }
    res.json({ success: true, count: rows.length, data: [...modules.values()] });
}

async function timetable(req, res) {
    const [data] = await pool.execute(`
        SELECT t.id, t.day_of_week, t.start_time, t.end_time, t.room,
               m.id AS module_id, m.name, m.code, e.academic_year, p.full_name AS teacher
        FROM timetable t
        JOIN modules m ON m.id = t.module_id
        JOIN enrollments e ON e.module_id = m.id
        JOIN students s ON s.id = e.student_id AND s.program_id = m.program_id
            AND s.academic_year = e.academic_year
        LEFT JOIN teachers p ON p.id = t.teacher_id
        WHERE s.id = CAST(? AS SIGNED)
        ORDER BY t.day_of_week, t.start_time, t.id`, [req.student.id]);
    res.json({ success: true, count: data.length, data });
}

module.exports = { grades, absences, timetable };
