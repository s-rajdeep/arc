const express = require('express');
const router = express.Router();
const {
  createSession,
  getSessions,
  getSessionById,
  getExerciseHistory
} = require('../controllers/workoutSessionController');

// GET /api/workout-sessions/exercise-history — Query exercise progression
router.get('/exercise-history', getExerciseHistory);

// GET /api/workout-sessions/:id — Retrieve single session
router.get('/:id', getSessionById);

// GET /api/workout-sessions — List user sessions
router.get('/', getSessions);

// POST /api/workout-sessions — Log completed session
router.post('/', createSession);

module.exports = router;
