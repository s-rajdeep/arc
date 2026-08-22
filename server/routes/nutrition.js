const express = require('express');
const router = express.Router();
const { getNutrition, getMessMealRecommendation } = require('../controllers/nutritionController');
const { optionalAuth } = require('../middleware/auth');

router.get('/', optionalAuth, getNutrition);
router.post('/mess-assistant', optionalAuth, getMessMealRecommendation);

module.exports = router;

