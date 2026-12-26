const router = require('express').Router();
const { list, setRead } = require('../controllers/notificationsController');

router.get('/', list);
router.patch('/:id/read', setRead);

module.exports = router;
