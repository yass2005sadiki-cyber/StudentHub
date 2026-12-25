const { deny } = require('../middleware/authMiddleware');

function getStudentById(req, res) {
    const { id } = req.params;
    if (id !== undefined) {
        if (!/^[1-9]\d{0,18}$/.test(id)) {
            return res.status(400).json({ success: false, message: 'Identifiant invalide' });
        }
        if (id !== String(req.student.id)) return deny(req, res);
    }
    res.json({ success: true, data: req.student });
}

module.exports = { getStudentById };
