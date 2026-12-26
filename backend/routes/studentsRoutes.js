const router = require('express').Router();
const { deny } = require('../middleware/authMiddleware');
const { getStudentById } = require('../controllers/studentsController');

router.get('/:id', getStudentById);
router.use(deny);

module.exports = router;
