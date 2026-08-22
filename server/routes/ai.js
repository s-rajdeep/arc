const express = require('express');
const router = express.Router();
const { chat, getStatus, substitute, getWeeklyReview, askAboutMyData } = require('../controllers/aiController');
const { optionalAuth } = require('../middleware/auth');

router.post('/chat', optionalAuth, chat);
router.get('/status', getStatus);
router.post('/substitute', optionalAuth, substitute);
router.post('/weekly-review', optionalAuth, getWeeklyReview);
router.post('/ask-data', optionalAuth, askAboutMyData);

module.exports = router;
