const express = require('express');
const router = express.Router();
const {
  generateWorkout,
  getCurrentWorkout,
  getWorkoutById,
  getWorkouts,
  createWorkout
} = require('../controllers/workoutController');
const { optionalAuth } = require('../middleware/auth');

// POST /api/workouts/candidates — Generate 3 distinct workout candidate options
router.post('/candidates', optionalAuth, require('../controllers/workoutController').getCandidates);

// POST /api/workouts/select — Save and activate chosen workout candidate
router.post('/select', optionalAuth, require('../controllers/workoutController').selectCandidate);

// POST /api/workouts/generate — Generate AI workout program
router.post('/generate', optionalAuth, generateWorkout);

// GET /api/workouts/current — Get user's active program
router.get('/current', optionalAuth, getCurrentWorkout);

// GET /api/workouts/:id — Get program by ID
router.get('/:id', optionalAuth, getWorkoutById);

// GET /api/workouts — Get all programs
router.get('/', optionalAuth, getWorkouts);

// POST /api/workouts — Create/save custom program
router.post('/', optionalAuth, createWorkout);

module.exports = router;
