const router = require('express').Router();
const { getAllAnnouncements, getAnnouncementById } = require('../controllers/announcementsController');
const { deny } = require('../middleware/authMiddleware');

router.get('/', getAllAnnouncements);
router.get('/:id', getAnnouncementById);
router.use(deny);

module.exports = router;
