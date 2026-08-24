const express = require('express');
const router = express.Router();
const {
  createSession,
  getSessions,
  getSessionById,
  getExerciseHistory
} = require('../controllers/workoutSessionController');
const { optionalAuth } = require('../middleware/auth');

// GET /api/workout-sessions/exercise-history — Query exercise progression
router.get('/exercise-history', optionalAuth, getExerciseHistory);

// GET /api/workout-sessions/:id — Retrieve single session
router.get('/:id', optionalAuth, getSessionById);

// GET /api/workout-sessions — List user sessions
router.get('/', optionalAuth, getSessions);

// POST /api/workout-sessions — Log completed session
router.post('/', optionalAuth, createSession);

module.exports = router;
