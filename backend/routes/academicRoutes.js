const router = require('express').Router();
const { grades, absences, timetable } = require('../controllers/academicController');
const { authenticate } = require('../middleware/authMiddleware');

router.get('/grades', authenticate, grades);
router.get('/absences', authenticate, absences);
router.get('/timetable', authenticate, timetable);

module.exports = router;
