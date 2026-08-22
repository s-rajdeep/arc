const express = require('express');
const router = express.Router();
const {
  getProgress,
  logWeight,
  getWeightHistory,
  getPRs
} = require('../controllers/progressController');

// POST /api/progress/weight — Log a new body weight entry
router.post('/weight', logWeight);

// GET /api/progress/weight/:userId — Retrieve weight history
router.get('/weight/:userId', getWeightHistory);

// GET /api/progress/prs/:userId — Get personal records
router.get('/prs/:userId', getPRs);

// GET /api/progress/:userId — Get progress summary
router.get('/:userId', getProgress);

// GET /api/progress — Support query param (?userId=...)
router.get('/', getProgress);

module.exports = router;
