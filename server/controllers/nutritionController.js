const User = require('../models/User');

/**
 * Get evidence-based nutrition guidelines and personalized macro recommendations.
 * Grounded in sports nutrition science:
 * - Protein: 1.6 - 2.2 g/kg total body mass for resistance-trained individuals (Morton et al., 2018).
 * - Fats: 20-30% of total energy intake (0.8 - 1.0 g/kg minimum for hormonal health).
 * - Carbohydrates: Primary substrate for high-intensity muscular work (3 - 5 g/kg baseline).
 */
exports.getNutrition = async (req, res, next) => {
  try {
    const { userId } = req.query;
    let personalized = null;

    if (userId) {
      const user = await User.findById(userId);
      if (user && user.weight) {
        const weightKg = user.weight;
        const proteinTargetGrams = Math.round(weightKg * 2.0); // 2.0 g/kg standard
        const fatTargetGrams = Math.max(50, Math.round(weightKg * 0.9));
        
        // Estimated TDEE baseline (Mifflin-St Jeor estimate or standard multiplier)
        let multiplier = 1.35;
        if (user.daysPerWeek >= 4) multiplier = 1.55;
        if (user.daysPerWeek >= 6) multiplier = 1.725;

        // Baseline BMR estimate
        const bmrEstimate = user.gender === 'Female' 
          ? (10 * weightKg) + (6.25 * (user.height || 165)) - (5 * (user.age || 25)) - 161
          : (10 * weightKg) + (6.25 * (user.height || 175)) - (5 * (user.age || 25)) + 5;

        let maintenanceCalories = Math.round(bmrEstimate * multiplier);
        let targetCalories = maintenanceCalories;

        if (user.goal === 'Fat Loss' || user.goal === 'Weight Loss') {
          targetCalories = Math.round(maintenanceCalories - 400); // Sustainable 300-500 kcal deficit
        } else if (user.goal === 'Muscle Gain' || user.goal === 'Hypertrophy') {
          targetCalories = Math.round(maintenanceCalories + 300); // 250-350 kcal surplus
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

