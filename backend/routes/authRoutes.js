const router = require('express').Router();
const { login } = require('../controllers/authController');
const { identify, limitLogin } = require('../middleware/authMiddleware');
const { getStudentById } = require('../controllers/studentsController');

router.post('/login', limitLogin, login);
router.get('/me', identify, (req, res) => {
    if (req.role === 'student') return getStudentById(req, res);
    res.json({ success: true, role: req.role, data: req.account });
});

module.exports = router;
