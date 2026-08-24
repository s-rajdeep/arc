const express = require('express');
const router = express.Router();
const {
  getNutrition,
  getMessMealRecommendation,
  logMeal,
  getMeals,
  deleteMeal,
  getFoods
} = require('../controllers/nutritionController');
const { optionalAuth } = require('../middleware/auth');

router.get('/', optionalAuth, getNutrition);
router.get('/foods', optionalAuth, getFoods);
router.post('/mess-assistant', optionalAuth, getMessMealRecommendation);
router.post('/meals', optionalAuth, logMeal);
router.get('/meals', optionalAuth, getMeals);
router.delete('/meals/:id', optionalAuth, deleteMeal);

module.exports = router;

