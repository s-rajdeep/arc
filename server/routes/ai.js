const express = require('express');
const router = express.Router();
const { chat, getStatus } = require('../controllers/aiController');

// GET /api/ai — AI service status
router.get('/', getStatus);
router.get('/status', getStatus);

// POST /api/ai/chat — Personalized chat with Arc AI coach
router.post('/chat', chat);

module.exports = router;
