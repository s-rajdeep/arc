/**
 * College Mess / Cafeteria Nutrition Assistant
 * Helps students and lifters compose optimal meals from variable available food options.
 */

// Common cafeteria & mess food nutritional reference estimates per standard serving
const FOOD_DATABASE = {
  'rice': { serving: '1 cup cooked (150g)', calories: 195, protein: 4, carbs: 44, fat: 0.5, category: 'carb' },
  'roti': { serving: '2 medium rotis', calories: 200, protein: 6, carbs: 38, fat: 2, category: 'carb' },
  'chapati': { serving: '2 medium chapatis', calories: 200, protein: 6, carbs: 38, fat: 2, category: 'carb' },
  'dal': { serving: '1 standard bowl (150g)', calories: 160, protein: 9, carbs: 22, fat: 3.5, category: 'protein-carb' },
  'paneer': { serving: '100g raw / curry serving', calories: 265, protein: 18, carbs: 4, fat: 20, category: 'protein-fat' },
  'eggs': { serving: '2 whole boiled eggs', calories: 145, protein: 13, carbs: 1, fat: 10, category: 'protein-fat' },
  'egg whites': { serving: '3 egg whites', calories: 51, protein: 11, carbs: 0.5, fat: 0.2, category: 'protein' },
  'curd': { serving: '1 cup (150g)', calories: 98, protein: 6, carbs: 8, fat: 5, category: 'dairy' },
  'yogurt': { serving: '1 cup (150g)', calories: 98, protein: 6, carbs: 8, fat: 5, category: 'dairy' },
  'chicken': { serving: '150g breast/curry pieces', calories: 240, protein: 32, carbs: 2, fat: 11, category: 'protein' },
  'fish': { serving: '150g cooked', calories: 200, protein: 28, carbs: 0, fat: 9, category: 'protein' },
  'soya chunks': { serving: '50g dry cooked', calories: 170, protein: 26, carbs: 16, fat: 0.5, category: 'protein' },
  'chana': { serving: '1 bowl cooked (150g)', calories: 210, protein: 11, carbs: 35, fat: 3, category: 'protein-carb' },
  'rajma': { serving: '1 bowl cooked (150g)', calories: 200, protein: 12, carbs: 34, fat: 1, category: 'protein-carb' },
  'salad': { serving: '1 bowl cucumber, tomato, carrot', calories: 35, protein: 1, carbs: 7, fat: 0.2, category: 'fiber' },
  'vegetables': { serving: '1 bowl mixed sabzi', calories: 120, protein: 3, carbs: 15, fat: 6, category: 'veggies' }
};

exports.generateMessMealRecommendation = ({
  availableFoods = [],
  userWeightKg = 75,
  userGoal = 'Muscle Gain',
  dietaryPreference = 'No Preference'
}) => {
  if (!availableFoods || availableFoods.length === 0) {
    return {
      success: false,
      message: 'Please provide at least 2 available mess food items (e.g. Rice, Dal, Paneer, Eggs, Curd).'
    };
  }

  // Determine target meal protein (aim for ~30–45g per meal for MPS stimulation)
  const targetMealProtein = Math.max(25, Math.min(50, Math.round((userWeightKg * 2.0) / 4)));

  const matchedItems = [];
  const normalizedInputs = availableFoods.map(f => f.trim().toLowerCase());

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;

  normalizedInputs.forEach(input => {
    // Check match in database
    const dbKey = Object.keys(FOOD_DATABASE).find(key => input.includes(key) || key.includes(input));

    if (dbKey) {
      const food = FOOD_DATABASE[dbKey];
      matchedItems.push({
        foodName: input.charAt(0).toUpperCase() + input.slice(1),
        suggestedPortion: food.serving,
        estimatedProtein: food.protein,
        estimatedCarbs: food.carbs,
        estimatedFat: food.fat,
        estimatedCalories: food.calories,
        category: food.category
      });

      totalCalories += food.calories;
      totalProtein += food.protein;
      totalCarbs += food.carbs;
      totalFat += food.fat;
    } else {
      // Unrecognized food fallback
      matchedItems.push({
        foodName: input.charAt(0).toUpperCase() + input.slice(1),
        suggestedPortion: '1 standard serving',
        estimatedProtein: 4,
        estimatedCarbs: 20,
        estimatedFat: 4,
        estimatedCalories: 130,
        category: 'general'
      });
      totalCalories += 130;
      totalProtein += 4;
      totalCarbs += 20;
      totalFat += 4;
    }
  });

  const tips = [
    `Target for this meal: ~${targetMealProtein}g protein to stimulate muscle protein synthesis (MPS).`,
    totalProtein < targetMealProtein 
      ? `This combination yields ~${totalProtein}g protein. Consider adding an extra serving of protein (e.g., extra eggs, curd, or paneer) to reach your ${targetMealProtein}g target.`
      : `Excellent protein density (~${totalProtein}g protein). This satisfies your optimal per-meal leucine threshold.`,
    userGoal === 'Fat Loss'
      ? 'For fat loss, prioritize larger portions of salad/dal and moderate the white rice/fried gravies.'
      : 'For muscle gain, ensure adequate carbohydrate intake (rice/roti) to fuel glycogen replenishment.'
  ];

  return {
    success: true,
    userGoal,
    targetMealProteinGrams: targetMealProtein,
    mealPlan: {
      items: matchedItems,
      estimatedTotals: {
        calories: Math.round(totalCalories),
        proteinGrams: Math.round(totalProtein),
        carbGrams: Math.round(totalCarbs),
        fatGrams: Math.round(totalFat)
      }
    },
    actionableTips: tips,
    disclaimer: 'Nutritional figures are evidence-based culinary estimates based on standard university/institutional mess preparation styles.'
  };
};
