/**
 * College Mess / Cafeteria Nutrition Assistant
 * Helps students and lifters compose optimal meals from variable available food options.
 */

// Common cafeteria & mess food nutritional reference estimates per standard serving
const FOOD_DATABASE = {
  'rice': { serving: '1 cup cooked (150g)', calories: 195, protein: 4, carbs: 44, fat: 0.5, category: 'carb' },
  'roti': { serving: '2 medium rotis', calories: 200, protein: 6, carbs: 38, fat: 2, category: 'carb' },
  'chapati': { serving: '2 medium chapatis', calories: 200, protein: 6, carbs: 38, fat: 2, category: 'carb' },
  'paratha': { serving: '1 plain/stuffed paratha', calories: 240, protein: 5, carbs: 32, fat: 10, category: 'carb' },
  'dal': { serving: '1 standard bowl (150g)', calories: 160, protein: 9, carbs: 22, fat: 3.5, category: 'protein-carb' },
  'sambar': { serving: '1 bowl (150g)', calories: 120, protein: 4, carbs: 18, fat: 2.5, category: 'carb-veggie' },
  'idli': { serving: '2 medium idlis (80g)', calories: 130, protein: 4, carbs: 26, fat: 0.5, category: 'carb' },
  'dosa': { serving: '1 plain dosa (80g)', calories: 165, protein: 4, carbs: 28, fat: 4, category: 'carb' },
  'poha': { serving: '1 bowl (150g)', calories: 210, protein: 4, carbs: 40, fat: 4, category: 'carb' },
  'upma': { serving: '1 bowl (150g)', calories: 190, protein: 5, carbs: 34, fat: 4, category: 'carb' },
  'paneer': { serving: '100g raw / curry serving', calories: 265, protein: 18, carbs: 4, fat: 20, category: 'protein-fat' },
  'tofu': { serving: '100g firm tofu', calories: 140, protein: 15, carbs: 3, fat: 8, category: 'protein' },
  'eggs': { serving: '2 whole boiled eggs', calories: 145, protein: 13, carbs: 1, fat: 10, category: 'protein-fat' },
  'egg': { serving: '1 whole boiled egg', calories: 72, protein: 6.5, carbs: 0.5, fat: 5, category: 'protein-fat' },
  'egg whites': { serving: '3 egg whites', calories: 51, protein: 11, carbs: 0.5, fat: 0.2, category: 'protein' },
  'curd': { serving: '1 cup (150g)', calories: 98, protein: 6, carbs: 8, fat: 5, category: 'dairy' },
  'yogurt': { serving: '1 cup (150g)', calories: 98, protein: 6, carbs: 8, fat: 5, category: 'dairy' },
  'milk': { serving: '1 glass (250ml)', calories: 150, protein: 8, carbs: 12, fat: 7.5, category: 'dairy' },
  'chicken': { serving: '150g breast/curry pieces', calories: 240, protein: 32, carbs: 2, fat: 11, category: 'protein' },
  'fish': { serving: '150g cooked', calories: 200, protein: 28, carbs: 0, fat: 9, category: 'protein' },
  'soya chunks': { serving: '50g dry cooked', calories: 170, protein: 26, carbs: 16, fat: 0.5, category: 'protein' },
  'chana': { serving: '1 bowl cooked (150g)', calories: 210, protein: 11, carbs: 35, fat: 3, category: 'protein-carb' },
  'rajma': { serving: '1 bowl cooked (150g)', calories: 200, protein: 12, carbs: 34, fat: 1, category: 'protein-carb' },
  'sprouts': { serving: '1 bowl mung sprouts (100g)', calories: 110, protein: 8, carbs: 18, fat: 0.8, category: 'protein-carb' },
  'salad': { serving: '1 bowl cucumber, tomato, carrot', calories: 35, protein: 1, carbs: 7, fat: 0.2, category: 'fiber' },
  'vegetables': { serving: '1 bowl mixed sabzi', calories: 120, protein: 3, carbs: 15, fat: 6, category: 'veggies' },
  'mixed sabzi': { serving: '1 bowl mixed sabzi', calories: 120, protein: 3, carbs: 15, fat: 6, category: 'veggies' },
  'oats': { serving: '50g dry oats', calories: 190, protein: 7, carbs: 33, fat: 3.5, category: 'carb' },
  'whey protein': { serving: '1 scoop (30g)', calories: 120, protein: 24, carbs: 2, fat: 1.5, category: 'protein' },
  'whey': { serving: '1 scoop (30g)', calories: 120, protein: 24, carbs: 2, fat: 1.5, category: 'protein' },
  'peanut butter': { serving: '2 tbsp (32g)', calories: 190, protein: 8, carbs: 7, fat: 16, category: 'fat' },
  'bread': { serving: '2 slices whole wheat', calories: 160, protein: 6, carbs: 28, fat: 2, category: 'carb' },
  'banana': { serving: '1 medium banana', calories: 105, protein: 1.3, carbs: 27, fat: 0.3, category: 'fruit' },
  'apple': { serving: '1 medium apple', calories: 95, protein: 0.5, carbs: 25, fat: 0.3, category: 'fruit' },
  'biryani': { serving: '1 standard plate (250g)', calories: 380, protein: 18, carbs: 50, fat: 12, category: 'composite' }
};

/**
 * Parses free text or food array to extract items with counts
 */
function parseFoodInput(input) {
  if (!input) return [];

  let items = [];
  if (Array.isArray(input)) {
    items = input;
  } else if (typeof input === 'string') {
    // If comma or newline separated
    if (input.includes(',') || input.includes('\n')) {
      items = input.split(/,|\n/).map(s => s.trim()).filter(Boolean);
    } else {
      // Natural language phrase: "I had 3 idlis and sambar", "2 rotis and 1 bowl dal"
      let clean = input.replace(/^(i had|i ate|having|ate|consumed|breakfast was|lunch was|dinner was)\s+/i, '');
      items = clean.split(/\s+(?:and|with|plus|\+)\s+/i).map(s => s.trim()).filter(Boolean);
    }
  }

  const parsed = [];
  for (const raw of items) {
    const str = raw.trim();
    if (!str) continue;

    // Detect leading quantity (e.g. "3 idlis", "2 boiled eggs", "1 bowl dal")
    const qtyMatch = str.match(/^(\d+(?:\.\d+)?)\s*(?:bowl|bowls|plate|plates|cup|cups|pieces|piece|serving|servings|slices|slice|scoop|scoops|tbsp|medium)?\s*(?:of\s+)?(.+)$/i);
    if (qtyMatch) {
      const qty = parseFloat(qtyMatch[1]);
      const name = qtyMatch[2].trim();
      parsed.push({ name, quantity: qty > 0 ? qty : 1 });
    } else {
      parsed.push({ name: str, quantity: 1 });
    }
  }

  return parsed;
}

exports.generateMessMealRecommendation = ({
  availableFoods = [],
  description = null,
  userWeightKg = 75,
  userGoal = 'Muscle Gain',
  dietaryPreference = 'No Preference'
}) => {
  const inputsToParse = description || availableFoods;
  const parsedInputs = parseFoodInput(inputsToParse);

  if (!parsedInputs || parsedInputs.length === 0) {
    return {
      success: false,
      message: 'Please provide food items or describe your meal (e.g. "3 idlis and sambar" or select items from the list).'
    };
  }

  // Determine target meal protein (aim for ~30–45g per meal for MPS stimulation)
  const targetMealProtein = Math.max(25, Math.min(50, Math.round((userWeightKg * 2.0) / 4)));

  const matchedItems = [];
  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;

  parsedInputs.forEach(({ name: rawName, quantity }) => {
    const input = rawName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    const qty = quantity || 1;

    // Find best match in database
    // 1. Exact match or includes
    const dbKey = Object.keys(FOOD_DATABASE).find(key => 
      input === key || input.includes(key) || (key.length > 3 && key.includes(input))
    );

    if (dbKey) {
      const food = FOOD_DATABASE[dbKey];
      const itemCal = Math.round(food.calories * qty);
      const itemPro = Math.round(food.protein * qty * 10) / 10;
      const itemCarb = Math.round(food.carbs * qty * 10) / 10;
      const itemFat = Math.round(food.fat * qty * 10) / 10;

      matchedItems.push({
        foodName: rawName.charAt(0).toUpperCase() + rawName.slice(1),
        suggestedPortion: qty > 1 ? `${qty} × ${food.serving}` : food.serving,
        portion: qty > 1 ? `${qty} × ${food.serving}` : food.serving,
        quantity: qty,
        estimatedProtein: itemPro,
        protein: itemPro,
        estimatedCarbs: itemCarb,
        carbs: itemCarb,
        estimatedFat: itemFat,
        fat: itemFat,
        estimatedCalories: itemCal,
        calories: itemCal,
        category: food.category
      });

      totalCalories += itemCal;
      totalProtein += itemPro;
      totalCarbs += itemCarb;
      totalFat += itemFat;
    } else {
      // Unrecognized food fallback
      const itemCal = Math.round(130 * qty);
      const itemPro = Math.round(4 * qty * 10) / 10;
      const itemCarb = Math.round(20 * qty * 10) / 10;
      const itemFat = Math.round(4 * qty * 10) / 10;

      matchedItems.push({
        foodName: rawName.charAt(0).toUpperCase() + rawName.slice(1),
        suggestedPortion: `${qty} standard serving`,
        portion: `${qty} standard serving`,
        quantity: qty,
        estimatedProtein: itemPro,
        protein: itemPro,
        estimatedCarbs: itemCarb,
        carbs: itemCarb,
        estimatedFat: itemFat,
        fat: itemFat,
        estimatedCalories: itemCal,
        calories: itemCal,
        category: 'general'
      });
      totalCalories += itemCal;
      totalProtein += itemPro;
      totalCarbs += itemCarb;
      totalFat += itemFat;
    }
  });

  const coachingTip = totalProtein < targetMealProtein
    ? `This meal yields ~${Math.round(totalProtein)}g protein. Consider adding extra protein (e.g. curd, eggs, or paneer) to reach your target of ~${targetMealProtein}g.`
    : `Excellent protein density (~${Math.round(totalProtein)}g protein). This satisfies your optimal per-meal leucine threshold for muscle protein synthesis.`;

  const tips = [
    `Target for this meal: ~${targetMealProtein}g protein to stimulate muscle protein synthesis (MPS).`,
    coachingTip,
    userGoal === 'Fat Loss'
      ? 'For fat loss, prioritize larger portions of salad/dal and moderate the white rice/fried gravies.'
      : 'For muscle gain, ensure adequate carbohydrate intake (rice/roti/oats) to fuel glycogen replenishment.'
  ];

  const estimatedTotals = {
    calories: Math.round(totalCalories),
    proteinGrams: Math.round(totalProtein * 10) / 10,
    carbGrams: Math.round(totalCarbs * 10) / 10,
    fatGrams: Math.round(totalFat * 10) / 10
  };

  const mealPlanData = {
    items: matchedItems,
    estimatedTotals,
    totalCalories: estimatedTotals.calories,
    totalProteinGrams: estimatedTotals.proteinGrams,
    totalCarbGrams: estimatedTotals.carbGrams,
    totalFatGrams: estimatedTotals.fatGrams
  };

  return {
    success: true,
    userGoal,
    targetMealProteinGrams: targetMealProtein,
    mealPlan: mealPlanData,
    recommendation: mealPlanData, // Backward compatible alias for frontend
    coachingTip,
    actionableTips: tips,
    disclaimer: 'Nutritional figures are evidence-based culinary estimates based on standard institutional & household preparation styles.'
  };
};
