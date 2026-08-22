const express = require('express');
const router = express.Router();
const {
  getRoutines,
  getRoutineById,
  createRoutine,
  updateRoutine,
  deleteRoutine,
  duplicateRoutine,
  activateRoutine
} = require('../controllers/routineController');
const { optionalAuth } = require('../middleware/auth');

router.get('/', optionalAuth, getRoutines);
router.get('/:id', optionalAuth, getRoutineById);
router.post('/', optionalAuth, createRoutine);
router.put('/:id', optionalAuth, updateRoutine);
router.delete('/:id', optionalAuth, deleteRoutine);
router.post('/:id/duplicate', optionalAuth, duplicateRoutine);
router.post('/:id/activate', optionalAuth, activateRoutine);

module.exports = router;
