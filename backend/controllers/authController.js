const pool = require('../config/mysql');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
    try {
        const { email, password } = req.body || {};

        // 1. Validation des champs
        if (
            typeof email !== 'string' ||
            typeof password !== 'string' ||
            email.trim().length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            !password ||
            Buffer.byteLength(password, 'utf8') > 72
        ) {
            return res.status(400).json({
                success: false,
                message: 'Email ou mot de passe invalide'
            });
        }

        // 2. Recherche de l'étudiant
        const [rows] = await pool.execute(
            `SELECT id, full_name, email, password_hash,
                    student_code, program_id, academic_year
             FROM students
             WHERE email = ?
             LIMIT 1`,
            [email.trim()]
        );

        if (!rows.length || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(rows[0].password_hash)) {
            return res.status(401).json({
                success: false,
                message: 'Email ou mot de passe incorrect'
            });
        }

        const student = rows[0];

        // 3. Vérification du mot de passe
        const isValidPassword = await bcrypt.compare(
            password,
            student.password_hash
        );

        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                message: 'Email ou mot de passe incorrect'
            });
        }

        // 4. Génération du token JWT
        const token = jwt.sign(
            {
                sub: String(student.id),
                role: 'student'
            },
            process.env.JWT_SECRET,
            {
                algorithm: 'HS256',
                expiresIn: process.env.JWT_EXPIRES_IN || '24h'
            }
        );

        // 5. Réponse
        return res.status(200).json({
            success: true,
            message: 'Connexion réussie',
            token,
            student: {
                id: student.id,
                full_name: student.full_name,
                email: student.email,
                student_code: student.student_code,
                program_id: student.program_id,
                academic_year: student.academic_year
            }
        });

    } catch (error) {


        return res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur'
        });
    }
};

module.exports = { login };