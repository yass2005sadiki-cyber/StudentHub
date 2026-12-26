const router = require('express').Router();
const { deny } = require('../middleware/authMiddleware');
const staff = require('../controllers/staffController');

router.use((req, res, next) => req.role === 'student' ? deny(req, res) : next());
router.post('/announcements', staff.publish);
router.get('/:resource', staff.list);
router.post('/:resource', staff.save);
router.patch('/:resource/:id', staff.save);

module.exports = router;
