const express = require('express');
const router = express.Router();
const {
  generateWorkout,
  getCurrentWorkout,
  getWorkoutById,
  getWorkouts,
  createWorkout
} = require('../controllers/workoutController');

// POST /api/workouts/generate — Generate AI workout program
router.post('/generate', generateWorkout);

// GET /api/workouts/current — Get user's active program
router.get('/current', getCurrentWorkout);

// GET /api/workouts/:id — Get program by ID
router.get('/:id', getWorkoutById);

// GET /api/workouts — Get all programs
router.get('/', getWorkouts);

// POST /api/workouts — Create/save custom program
router.post('/', createWorkout);

module.exports = router;
