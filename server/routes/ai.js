const express = require('express');
const router = express.Router();
const { chat } = require('../controllers/aiController');

// GET /api/ai — AI service status
router.get('/', chat);

// POST /api/ai/chat — Chat with AI coach (placeholder for future implementation)
router.post('/chat', chat);

module.exports = router;
