const express = require('express');
const router = express.Router();
const { getExercises, getExerciseById, getExerciseHistory, seedExercisesIfEmpty } = require('../controllers/exerciseController');
const { optionalAuth } = require('../middleware/auth');

router.get('/', getExercises);
router.post('/seed', async (req, res, next) => {
  try {
    await seedExercisesIfEmpty();
    res.json({ success: true, message: 'Exercise catalog seed check executed' });
  } catch (err) {
    next(err);
  }
});
router.get('/:id', getExerciseById);
router.get('/:id/history', optionalAuth, getExerciseHistory);

module.exports = router;
