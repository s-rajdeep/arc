const express = require('express');
const router = express.Router();
const {
  getProgress,
  logWeight,
  getWeightHistory,
  getPRs
} = require('../controllers/progressController');
const { optionalAuth } = require('../middleware/auth');

// POST /api/progress/weight — Log a new body weight entry
router.post('/weight', optionalAuth, logWeight);

// GET /api/progress/weight/:userId — Retrieve weight history
router.get('/weight/:userId', optionalAuth, getWeightHistory);

// GET /api/progress/prs/:userId — Get personal records
router.get('/prs/:userId', optionalAuth, getPRs);

// GET /api/progress/:userId — Get progress summary
router.get('/:userId', optionalAuth, getProgress);

// GET /api/progress — Support query param (?userId=...)
router.get('/', optionalAuth, getProgress);

module.exports = router;
