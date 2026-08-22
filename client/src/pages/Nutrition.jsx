import React, { useState, useEffect } from 'react';
import { getNutrition, getMessMealRecommendation } from '../services/api';
import './Nutrition.css';

export default function Nutrition() {
  const [nutritionData, setNutritionData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // College Mess Assistant State
  const [selectedMessFoods, setSelectedMessFoods] = useState(['Rice', 'Dal', 'Paneer', 'Curd', 'Eggs']);
  const [customFoodInput, setCustomFoodInput] = useState('');
  const [messResult, setMessResult] = useState(null);
  const [messLoading, setMessLoading] = useState(false);

  const userId = localStorage.getItem('arc_user_id');

  const commonMessOptions = [
    'Rice', 'Roti', 'Dal', 'Paneer', 'Eggs', 'Egg Whites', 'Curd', 'Chicken',
    'Soya Chunks', 'Chana', 'Rajma', 'Salad', 'Mixed Sabzi'
  ];

  useEffect(() => {
    loadNutritionOverview();
    calculateMessPlan(['Rice', 'Dal', 'Paneer', 'Curd', 'Eggs']);
  }, []);

  const loadNutritionOverview = async () => {
    try {
      setLoading(true);
      const res = await getNutrition(userId);
      setNutritionData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateMessPlan = async (foods) => {
    try {
      setMessLoading(true);
      const res = await getMessMealRecommendation(foods, userId);
      setMessResult(res);
    } catch (err) {
      console.warn('Mess assistant error:', err.message);
    } finally {
      setMessLoading(false);
    }
  };

  const toggleMessFood = (food) => {
    let updated;
    if (selectedMessFoods.includes(food)) {
      updated = selectedMessFoods.filter((f) => f !== food);
    } else {
      updated = [...selectedMessFoods, food];
    }
    setSelectedMessFoods(updated);
    if (updated.length > 0) {
      calculateMessPlan(updated);
    }
  };

  const handleAddCustomFood = (e) => {
    e.preventDefault();
    if (!customFoodInput.trim()) return;
    const food = customFoodInput.trim();
    if (!selectedMessFoods.includes(food)) {
      const updated = [...selectedMessFoods, food];
      setSelectedMessFoods(updated);
      calculateMessPlan(updated);
    }
    setCustomFoodInput('');
  };

  return (
    <div className="nutrition-page">
      <div className="nutrition-header">
        <h1>🥗 Evidence-Based Nutrition & College Mess Assistant</h1>
        <p>Scientific macronutrient targets paired with real-world cafeteria & mess meal optimization.</p>
      </div>

      {loading ? (
        <div className="loading-spinner">Loading sports nutrition profile...</div>
      ) : error ? (
        <div className="error-card">{error}</div>
      ) : (
        <>
          {/* Macro Targets Ribbon */}
          {nutritionData?.personalized && (
            <div className="macro-targets-card">
              <div className="macro-card-header">
                <h2>🎯 Daily Macronutrient Targets</h2>
                <span className="macro-goal-badge">{nutritionData.personalized.goal}</span>
              </div>

              <div className="macros-grid">
                <div className="macro-stat-box calories">
                  <span className="m-label">Target Energy</span>
                  <span className="m-val">{nutritionData.personalized.targetCalories} kcal</span>
                  <span className="m-sub">Daily Caloric Target</span>
                </div>
                <div className="macro-stat-box protein">
                  <span className="m-label">Protein (2.0 g/kg)</span>
                  <span className="m-val">{nutritionData.personalized.macros.proteinGrams}g</span>
                  <span className="m-sub">Muscle Protein Synthesis</span>
                </div>
                <div className="macro-stat-box carbs">
                  <span className="m-label">Carbohydrates</span>
                  <span className="m-val">{nutritionData.personalized.macros.carbGrams}g</span>
                  <span className="m-sub">Glycogen & Training Fuel</span>
                </div>
                <div className="macro-stat-box fats">
                  <span className="m-label">Fats</span>
                  <span className="m-val">{nutritionData.personalized.macros.fatGrams}g</span>
                  <span className="m-sub">Hormonal Health</span>
                </div>
              </div>
            </div>
          )}

          {/* College Mess Assistant Section */}
          <div className="mess-assistant-section">
            <div className="mess-section-header">
              <div>
                <h2>🍱 College Mess & Cafeteria Meal Assistant</h2>
                <p>Select what is currently available on the menu to optimize your meal for protein & calories.</p>
              </div>
            </div>

            {/* Quick food selector chips */}
            <div className="mess-selector-box">
              <label>Select Available Food Items Today:</label>
              <div className="food-chips-grid">
                {commonMessOptions.map((food) => {
                  const isSelected = selectedMessFoods.includes(food);
                  return (
                    <button
                      key={food}
                      type="button"
                      className={`food-chip ${isSelected ? 'selected' : ''}`}
                      onClick={() => toggleMessFood(food)}
                    >
                      {isSelected ? '✓ ' : '+ '} {food}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleAddCustomFood} className="custom-food-form">
                <input
                  type="text"
                  placeholder="Add custom item (e.g. Samosa, Sprouts, Peanut Butter)..."
                  value={customFoodInput}
                  onChange={(e) => setCustomFoodInput(e.target.value)}
                />
                <button type="submit">+ Add</button>
              </form>
            </div>

            {/* Calculated Plan Output */}
            {messResult && messResult.mealPlan && (
              <div className="mess-result-card">
                <div className="mess-result-top">
                  <div>
                    <h3>Estimated Meal Breakdown</h3>
                    <p className="target-note">Target Meal Protein: ~{messResult.targetMealProteinGrams}g</p>
                  </div>
                  <div className="mess-totals-pill">
                    <span>
                      🔥 <strong>{messResult.mealPlan.estimatedTotals.calories}</strong> kcal
                    </span>
                    <span>•</span>
                    <span className="protein-highlight">
                      🥩 <strong>{messResult.mealPlan.estimatedTotals.proteinGrams}g</strong> protein
                    </span>
                  </div>
                </div>

                <div className="mess-items-table">
                  <div className="table-header">
                    <span>Item</span>
                    <span>Suggested Portion</span>
                    <span>Protein</span>
                    <span>Carbs</span>
                    <span>Fat</span>
                    <span>Calories</span>
                  </div>
                  {messResult.mealPlan.items.map((item, idx) => (
                    <div key={idx} className="table-row">
                      <span className="item-name">{item.foodName}</span>
                      <span className="item-portion">{item.suggestedPortion}</span>
                      <span className="item-p">{item.estimatedProtein}g</span>
                      <span className="item-c">{item.estimatedCarbs}g</span>
                      <span className="item-f">{item.estimatedFat}g</span>
                      <span className="item-cal">{item.estimatedCalories} kcal</span>
                    </div>
                  ))}
                </div>

                {/* Coaching Tips */}
                {messResult.actionableTips && (
                  <div className="mess-tips-box">
                    <h4>💡 Cafeteria Coaching Guidance:</h4>
                    <ul>
                      {messResult.actionableTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
