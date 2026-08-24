const mongoose = require('mongoose');
const User = require('../models/User');
const Nutrition = require('../models/Nutrition');
const Food = require('../models/Food');
const fs = require('fs');
const path = require('path');
const { generateMessMealRecommendation } = require('../services/nutritionService');

/**
 * Seed food database from foods.json — idempotent (upserts by name)
 */
exports.seedFoodsIfEmpty = async () => {
  try {
    const filePath = path.join(__dirname, '../data/foods.json');
    if (!fs.existsSync(filePath)) return;

    const rawData = fs.readFileSync(filePath, 'utf-8');
    const foods = JSON.parse(rawData);

    const bulkOps = foods.map(food => ({
      updateOne: {
        filter: { name: food.name },
        update: { $set: food },
        upsert: true
      }
    }));

    const result = await Food.bulkWrite(bulkOps);
    if (result.upsertedCount > 0 || result.modifiedCount > 0) {
      console.log(`✅ Synced ${foods.length} foods into catalog (${result.upsertedCount} new, ${result.modifiedCount} updated).`);
    }
  } catch (err) {
    console.error('Error seeding foods:', err);
  }
};

/**
 * @desc    Get all foods from catalog with search and category filters
 * @route   GET /api/nutrition/foods or GET /api/foods
 * @access  Public
 */
exports.getFoods = async (req, res, next) => {
  try {
    // Ensure foods are seeded
    await exports.seedFoodsIfEmpty();

    const { search, category } = req.query;
    const query = { isActive: true };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { subCategory: { $regex: search, $options: 'i' } },
        { notes: { $regex: search, $options: 'i' } }
      ];
    }

    if (category && category !== 'All') {
      query.category = { $regex: new RegExp(`^${category}$`, 'i') };
    }

    const foods = await Food.find(query).sort({ category: 1, name: 1 }).lean();

    res.status(200).json({
      success: true,
      count: foods.length,
      foods
    });
  } catch (err) {
    next(err);
  }
};


/**
 * Get evidence-based nutrition guidelines and personalized macro recommendations.
 */
exports.getNutrition = async (req, res, next) => {
  try {
    const userId = req.query.userId || (req.user ? req.user._id : null);
    let personalized = null;

    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      const user = await User.findById(userId);
      if (user && user.weight) {
        const weightKg = user.weight;
        const proteinTargetGrams = Math.round(weightKg * 2.0); // 2.0 g/kg standard
        const fatTargetGrams = Math.max(50, Math.round(weightKg * 0.9));
        
        let multiplier = 1.35;
        if (user.daysPerWeek >= 4) multiplier = 1.55;
        if (user.daysPerWeek >= 6) multiplier = 1.725;

        const bmrEstimate = user.gender === 'Female' 
          ? (10 * weightKg) + (6.25 * (user.height || 165)) - (5 * (user.age || 25)) - 161
          : (10 * weightKg) + (6.25 * (user.height || 175)) - (5 * (user.age || 25)) + 5;

        let maintenanceCalories = Math.round(bmrEstimate * multiplier);
        let targetCalories = maintenanceCalories;

        if (user.goal === 'Fat Loss' || user.goal === 'Weight Loss') {
          targetCalories = Math.round(maintenanceCalories - 400);
        } else if (user.goal === 'Muscle Gain' || user.goal === 'Hypertrophy') {
          targetCalories = Math.round(maintenanceCalories + 300);
        }

        const proteinCalories = proteinTargetGrams * 4;
        const fatCalories = fatTargetGrams * 9;
        const carbCalories = Math.max(400, targetCalories - (proteinCalories + fatCalories));
        const carbTargetGrams = Math.round(carbCalories / 4);

        personalized = {
          userName: user.name,
          goal: user.goal,
          bodyWeightKg: weightKg,
          dietPreference: user.diet || 'No Preference',
          targetCalories,
          macros: {
            proteinGrams: proteinTargetGrams,
            carbGrams: carbTargetGrams,
            fatGrams: fatTargetGrams
          },
          guidelines: [
            `Distribute protein evenly across 3–5 meals (~${Math.round(proteinTargetGrams / 4)}g per meal) for optimal muscle protein synthesis (MPS).`,
            `Prioritize hydration: aim for 35–45 mL of water per kg of body weight daily (${Math.round((weightKg * 40) / 1000 * 10) / 10} L/day).`,
            `Consume 20–30g of protein within 2 hours post-workout to support muscle repair.`
          ]
        };
      }
    }

    res.status(200).json({
      success: true,
      data: {
        personalized,
        evidencePrinciples: {
          proteinRecommendation: '1.6 to 2.2 g/kg body weight per day (ISSN / Morton et al., 2018)',
          fatRecommendation: '0.8 to 1.0 g/kg body weight per day for endocrine health',
          energyBalance: 'Mild 300-500 kcal deficit for fat loss; 200-350 kcal surplus for lean hypertrophy'
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get College Mess / Cafeteria meal breakdown based on available foods
 * @route   POST /api/nutrition/mess-assistant
 * @access  Public / Protected
 */
exports.getMessMealRecommendation = async (req, res, next) => {
  try {
    const { availableFoods, description, userId } = req.body;

    let userWeight = 75;
    let userGoal = 'Muscle Gain';
    let diet = 'No Preference';

    const resolvedUserId = userId || (req.user ? req.user._id : null);
    if (resolvedUserId && mongoose.Types.ObjectId.isValid(resolvedUserId)) {
      const user = await User.findById(resolvedUserId);
      if (user) {
        if (user.weight) userWeight = user.weight;
        if (user.goal) userGoal = user.goal;
        if (user.diet) diet = user.diet;
      }
    }

    const result = generateMessMealRecommendation({
      availableFoods,
      description,
      userWeightKg: userWeight,
      userGoal,
      dietaryPreference: diet
    });

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Log a new meal with items and macros
 * @route   POST /api/nutrition/meals
 * @access  Public / Protected
 */
exports.logMeal = async (req, res, next) => {
  try {
    const resolvedUserId = req.body.userId || (req.user ? req.user._id : null);

    if (!resolvedUserId) {
      return res.status(400).json({ success: false, error: 'User ID is required to log meals' });
    }

    const { mealName, items, notes, date } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Meal must contain at least 1 food item' });
    }

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;

    const validatedItems = items.map(item => {
      const qty = Number(item.quantity) || 1;
      const cal = (Number(item.calories) || 0) * qty;
      const pro = (Number(item.protein) || 0) * qty;
      const carb = (Number(item.carbs) || 0) * qty;
      const fat = (Number(item.fat) || 0) * qty;

      totalCalories += cal;
      totalProtein += pro;
      totalCarbs += carb;
      totalFat += fat;

      return {
        foodName: item.foodName,
        portion: item.portion || '1 serving',
        quantity: qty,
        calories: Math.round(cal),
        protein: Math.round(pro * 10) / 10,
        carbs: Math.round(carb * 10) / 10,
        fat: Math.round(fat * 10) / 10,
        category: item.category || 'general'
      };
    });

    const meal = await Nutrition.create({
      userId: resolvedUserId,
      mealName: mealName || 'Meal',
      items: validatedItems,
      totalCalories: Math.round(totalCalories),
      totalProtein: Math.round(totalProtein * 10) / 10,
      totalCarbs: Math.round(totalCarbs * 10) / 10,
      totalFat: Math.round(totalFat * 10) / 10,
      notes: notes || '',
      date: date ? new Date(date) : new Date()
    });

    res.status(201).json({
      success: true,
      message: 'Meal logged successfully',
      meal
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get logged meals for a user on a given day or date range
 * @route   GET /api/nutrition/meals
 * @access  Public / Protected
 */
exports.getMeals = async (req, res, next) => {
  try {
    const resolvedUserId = req.query.userId || (req.user ? req.user._id : null);

    if (!resolvedUserId) {
      return res.status(400).json({ success: false, error: 'User ID is required' });
    }

    // Date-wise filtering: if date is provided, filter for that day.
    // If date is not provided, default to today's date unless all=true.
    let query = { userId: resolvedUserId };
    
    if (req.query.date) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.date)) {
        const [year, month, day] = req.query.date.split('-').map(Number);
        const startOfDay = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
        const endOfDay = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
        query.date = { $gte: startOfDay, $lte: endOfDay };
      } else {
        const targetDate = new Date(req.query.date);
        const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);
        query.date = { $gte: startOfDay, $lte: endOfDay };
      }
    } else if (req.query.all !== 'true') {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      query.date = { $gte: startOfDay, $lte: endOfDay };
    }

    const meals = await Nutrition.find(query).sort({ date: 1, createdAt: 1 });

    let dayCalories = 0;
    let dayProtein = 0;
    let dayCarbs = 0;
    let dayFat = 0;

    meals.forEach(m => {
      dayCalories += m.totalCalories || 0;
      dayProtein += m.totalProtein || 0;
      dayCarbs += m.totalCarbs || 0;
      dayFat += m.totalFat || 0;
    });

    res.status(200).json({
      success: true,
      count: meals.length,
      totals: {
        calories: Math.round(dayCalories),
        protein: Math.round(dayProtein * 10) / 10,
        carbs: Math.round(dayCarbs * 10) / 10,
        fat: Math.round(dayFat * 10) / 10
      },
      meals
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Delete a logged meal
 * @route   DELETE /api/nutrition/meals/:id
 * @access  Public / Protected
 */
exports.deleteMeal = async (req, res, next) => {
  try {
    const { id } = req.params;
    const resolvedUserId = (req.body && req.body.userId) || req.query.userId || (req.user ? req.user._id : null);

    const meal = await Nutrition.findById(id);
    if (!meal) {
      return res.status(404).json({ success: false, error: 'Meal log not found' });
    }

    if (resolvedUserId && meal.userId && meal.userId.toString() !== resolvedUserId.toString()) {
      return res.status(403).json({ success: false, error: 'Access denied: You cannot delete another user\'s meal log' });
    }

    await Nutrition.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Meal removed successfully'
    });
  } catch (err) {
    next(err);
  }
};
