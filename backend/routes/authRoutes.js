const router = require('express').Router();
const { login } = require('../controllers/authController');
const { authenticate, limitLogin } = require('../middleware/authMiddleware');
const { getStudentById } = require('../controllers/studentsController');

router.post('/login', limitLogin, login);
router.get('/me', authenticate, getStudentById);

module.exports = router;
