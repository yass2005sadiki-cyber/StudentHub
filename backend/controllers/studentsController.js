
const mysqlPool = require('../config/mysql');

async function getAllStudents(req, res) {
    try {
        const [students] = await mysqlPool.query(`
            SELECT
                id,
                full_name,
                email,
                student_code,
                program_id,
                academic_year,
                created_at
            FROM students
            ORDER BY id ASC
        `);

        res.status(200).json({
            success: true,
            count: students.length,
            data: students
        });

    } catch (error) {
        console.error('Get students error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error retrieving students'
        });
    }
}
async function getStudentById(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid student ID'
            });
        }

        const [students] = await mysqlPool.query(
            `SELECT
                id,
                full_name,
                email,
                student_code,
                program_id,
                academic_year,
                created_at
            FROM students
            WHERE id = ?`,
            [id]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        res.status(200).json({
            success: true,
            data: students[0]
        });

    } catch (error) {
        console.error('Get student by ID error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error retrieving student'
        });
    }
}
async function createStudent(req, res) {
    try {
        const {
            full_name,
            email,
            student_code,
            program_id,
            academic_year
        } = req.body;

        if (!full_name || !email || !student_code) {
            return res.status(400).json({
                success: false,
                message: 'Full name, email and student code are required'
            });
        }

        const [result] = await mysqlPool.query(
            `INSERT INTO students
            (full_name, email, student_code, program_id, academic_year, password_hash)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                full_name,
                email,
                student_code,
                program_id || null,
                academic_year || null,
                'TEMPORARY_HASH'
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Student created successfully',
            studentId: result.insertId
        });

    } catch (error) {
        console.error('Create student error:', error.message);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email or student code already exists'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Error creating student'
        });
    }
}

async function updateStudent(req, res) {
    try {
        const { id } = req.params;
        const {
            full_name,
            email,
            student_code,
            program_id,
            academic_year
        } = req.body;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid student ID'
            });
        }

        if (!full_name || !email || !student_code) {
            return res.status(400).json({
                success: false,
                message: 'Full name, email and student code are required'
            });
        }

        const [existing] = await mysqlPool.query(
            'SELECT id FROM students WHERE id = ?',
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        await mysqlPool.query(
            `UPDATE students
             SET full_name = ?,
                 email = ?,
                 student_code = ?,
                 program_id = ?,
                 academic_year = ?
             WHERE id = ?`,
            [
                full_name,
                email,
                student_code,
                program_id || null,
                academic_year || null,
                id
            ]
        );

        res.status(200).json({
            success: true,
            message: 'Student updated successfully'
        });

    } catch (error) {
        console.error('Update student error:', error.message);

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email or student code already exists'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Error updating student'
        });
    }
}
async function deleteStudent(req, res) {
    try {
        const { id } = req.params;

        if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid student ID'
            });
        }

        const [result] = await mysqlPool.query(
            'DELETE FROM students WHERE id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Student deleted successfully'
        });

    } catch (error) {
        console.error('Delete student error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Error deleting student'
        });
    }
}

module.exports = {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent
};
