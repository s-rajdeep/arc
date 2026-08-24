import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNutrition, getMessMealRecommendation, logMeal, getMeals, deleteMeal, getFoods } from '../services/api';
import { useToast } from '../context/ToastContext';
import './Nutrition.css';

export default function Nutrition() {
  const navigate = useNavigate();
  const toast = useToast();
  const [nutritionData, setNutritionData] = useState(null);
  const [loggedMeals, setLoggedMeals] = useState([]);
  const [dailyTotals, setDailyTotals] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  const [foodCatalog, setFoodCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [selectedDate, setSelectedDate] = useState(getTodayDateString());

  // Meal Logger Modal State
  const [isLoggingMeal, setIsLoggingMeal] = useState(false);
  const [mealType, setMealType] = useState('Lunch');
  const [currentMealItems, setCurrentMealItems] = useState([]);
  const [foodSearch, setFoodSearch] = useState('');
  const [foodCategory, setFoodCategory] = useState('All');
  const [customItem, setCustomItem] = useState({ foodName: '', calories: '', protein: '', carbs: '', fat: '', portion: '1 serving' });
  const [showCustomFoodForm, setShowCustomFoodForm] = useState(false);

  // Mess Assistant State
  const [selectedMessFoods, setSelectedMessFoods] = useState(['Rice', 'Dal', 'Paneer', 'Curd', 'Eggs']);
  const [messCustomText, setMessCustomText] = useState('');
  const [messResult, setMessResult] = useState(null);
  const [messLoading, setMessLoading] = useState(false);

  const userId = localStorage.getItem('arc_user_id');

  useEffect(() => {
    loadAllNutritionData();
  }, [selectedDate]);

  const loadAllNutritionData = async () => {
    try {
      setLoading(true);
      const [guidelinesRes, mealsRes, foodsRes] = await Promise.all([
        getNutrition(userId).catch(() => ({ data: null })),
        userId ? getMeals(userId, selectedDate).catch(() => ({ meals: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 } })) : Promise.resolve({ meals: [], totals: { calories: 0, protein: 0, carbs: 0, fat: 0 } }),
        getFoods().catch(() => ({ foods: [] }))
      ]);

      if (guidelinesRes && guidelinesRes.data) {
        setNutritionData(guidelinesRes.data);
      }
      if (mealsRes && mealsRes.meals) {
        setLoggedMeals(mealsRes.meals);
        setDailyTotals(mealsRes.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 });
      }
      if (foodsRes && foodsRes.foods && foodsRes.foods.length > 0) {
        setFoodCatalog(foodsRes.foods);
      }

      if (selectedMessFoods.length > 0) {
        calculateMessPlan({ availableFoods: selectedMessFoods });
      }
    } catch (err) {
      setError(err.message);
      toast.error('Failed to load nutrition data: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (newDateStr) => {
    if (!newDateStr) return;
    setSelectedDate(newDateStr);
  };

  const shiftDate = (days) => {
    const current = new Date(selectedDate + 'T00:00:00');
    current.setDate(current.getDate() + days);
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    handleDateChange(`${year}-${month}-${day}`);
  };

  const calculateMessPlan = async (params) => {
    try {
      setMessLoading(true);
      const res = await getMessMealRecommendation({
        ...params,
        userId
      });
      setMessResult(res);
    } catch (err) {
      console.warn('Mess assistant notice:', err.message);
    } finally {
      setMessLoading(false);
    }
  };

  const handleCustomTextSubmit = (e) => {
    e.preventDefault();
    if (!messCustomText.trim()) return;
    calculateMessPlan({ description: messCustomText.trim() });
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
      calculateMessPlan({ availableFoods: updated });
    }
  };

  // Auto-fill nutrition from catalog food item
  const handleAddFoodToMeal = (food) => {
    const existingIndex = currentMealItems.findIndex(i => i.foodName.toLowerCase() === food.name.toLowerCase());
    if (existingIndex >= 0) {
      const updated = [...currentMealItems];
      const newQty = (updated[existingIndex].quantity || 1) + 1;
      updated[existingIndex].quantity = newQty;
      setCurrentMealItems(updated);
      toast.info(`Increased ${food.name} to ${newQty} servings (${Math.round((food.calories || 0) * newQty)} kcal)`);
    } else {
      const newItem = {
        foodName: food.name,
        portion: food.serving,
        baseServing: food.serving,
        quantity: 1,
        baseCalories: Number(food.calories) || 0,
        baseProtein: Number(food.protein) || 0,
        baseCarbs: Number(food.carbs) || 0,
        baseFat: Number(food.fat) || 0,
        calories: Number(food.calories) || 0,
        protein: Number(food.protein) || 0,
        carbs: Number(food.carbs) || 0,
        fat: Number(food.fat) || 0,
        category: food.category || 'General'
      };
      setCurrentMealItems([...currentMealItems, newItem]);
      toast.success(`Added ${food.name} (${food.calories} kcal, ${food.protein}g P, ${food.carbs}g C, ${food.fat}g F auto-filled)`);
    }
  };

  const handleUpdateItemQuantity = (index, delta) => {
    const updated = [...currentMealItems];
    const newQty = (updated[index].quantity || 1) + delta;
    if (newQty <= 0) {
      updated.splice(index, 1);
    } else {
      const roundedQty = Math.round(newQty * 10) / 10;
      updated[index].quantity = roundedQty;
    }
    setCurrentMealItems(updated);
  };

  const handleAddCustomFoodSubmit = (e) => {
    e.preventDefault();
    if (!customItem.foodName.trim()) {
      toast.error('Please enter food name');
      return;
    }
    const cal = Number(customItem.calories) || 0;
    const pro = Number(customItem.protein) || 0;
    const carb = Number(customItem.carbs) || 0;
    const fat = Number(customItem.fat) || 0;

    setCurrentMealItems([
      ...currentMealItems,
      {
        foodName: customItem.foodName.trim(),
        portion: customItem.portion.trim() || '1 serving',
        baseServing: customItem.portion.trim() || '1 serving',
        quantity: 1,
        baseCalories: cal,
        baseProtein: pro,
        baseCarbs: carb,
        baseFat: fat,
        calories: cal,
        protein: pro,
        carbs: carb,
        fat: fat,
        category: 'Custom'
      }
    ]);
    setCustomItem({ foodName: '', calories: '', protein: '', carbs: '', fat: '', portion: '1 serving' });
    setShowCustomFoodForm(false);
    toast.info('Custom food item added.');
  };

  const handleSaveMeal = async () => {
    if (!userId) {
      toast.warning('Please log in to your Arc account to save meals.');
      navigate('/auth');
      return;
    }

    if (currentMealItems.length === 0) {
      toast.error('Please add at least 1 food item to your meal.');
      return;
    }

    try {
      const payloadItems = currentMealItems.map(item => {
        const qty = item.quantity || 1;
        const baseCal = item.baseCalories !== undefined ? item.baseCalories : item.calories;
        const basePro = item.baseProtein !== undefined ? item.baseProtein : item.protein;
        const baseCarb = item.baseCarbs !== undefined ? item.baseCarbs : item.carbs;
        const baseFat = item.baseFat !== undefined ? item.baseFat : item.fat;

        return {
          foodName: item.foodName,
          portion: item.portion || item.baseServing || '1 serving',
          quantity: qty,
          calories: baseCal,
          protein: basePro,
          carbs: baseCarb,
          fat: baseFat,
          category: item.category || 'General'
        };
      });

      await logMeal({
        userId,
        mealName: mealType,
        items: payloadItems,
        date: selectedDate
      });

      toast.success(`${mealType} saved to ${selectedDate === getTodayDateString() ? "today's" : selectedDate} log.`);
      setIsLoggingMeal(false);
      setCurrentMealItems([]);

      const updatedMeals = await getMeals(userId, selectedDate);
      setLoggedMeals(updatedMeals.meals || []);
      setDailyTotals(updatedMeals.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 });
    } catch (err) {
      toast.error('Failed to log meal: ' + err.message);
    }
  };

  const handleDeleteMeal = async (mealId) => {
    if (!window.confirm('Delete this meal entry?')) return;
    try {
      await deleteMeal(mealId, userId);
      toast.success('Meal entry removed.');
      const updatedMeals = await getMeals(userId, selectedDate);
      setLoggedMeals(updatedMeals.meals || []);
      setDailyTotals(updatedMeals.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 });
    } catch (err) {
      toast.error('Failed to delete meal: ' + err.message);
    }
  };

  const handleLogMessRecommendation = async () => {
    if (!userId) {
      toast.warning('Please log into your Arc profile to save meals.');
      navigate('/auth');
      return;
    }
    const rec = messResult?.recommendation || messResult?.mealPlan;
    if (!rec?.items || rec.items.length === 0) {
      toast.error('No meal recommendation available to log.');
      return;
    }

    try {
      const items = rec.items.map(item => ({
        foodName: item.foodName,
        portion: item.suggestedPortion || item.portion || '1 serving',
        quantity: item.quantity || 1,
        calories: item.estimatedCalories || item.calories || 150,
        protein: item.estimatedProtein || item.protein || 10,
        carbs: item.estimatedCarbs || item.carbs || 20,
        fat: item.estimatedFat || item.fat || 5,
        category: 'Mess'
      }));

      await logMeal({
        userId,
        mealName: 'Cafeteria / Mess Meal',
        items,
        date: selectedDate
      });

      toast.success(`Meal saved to ${selectedDate === getTodayDateString() ? "today's" : selectedDate} log.`);
      const updatedMeals = await getMeals(userId, selectedDate);
      setLoggedMeals(updatedMeals.meals || []);
      setDailyTotals(updatedMeals.totals || { calories: 0, protein: 0, carbs: 0, fat: 0 });
    } catch (err) {
      toast.error('Failed to save meal: ' + err.message);
    }
  };

  // Compute Targets
  const targetCalories = nutritionData?.personalized?.targetCalories || 2400;
  const targetProtein = nutritionData?.personalized?.macros?.proteinGrams || 150;
  const targetCarbs = nutritionData?.personalized?.macros?.carbGrams || 270;
  const targetFat = nutritionData?.personalized?.macros?.fatGrams || 65;

  const currentMealCalories = currentMealItems.reduce((acc, i) => {
    const base = i.baseCalories !== undefined ? i.baseCalories : i.calories;
    return acc + ((base || 0) * (i.quantity || 1));
  }, 0);
  const currentMealProtein = currentMealItems.reduce((acc, i) => {
    const base = i.baseProtein !== undefined ? i.baseProtein : i.protein;
    return acc + ((base || 0) * (i.quantity || 1));
  }, 0);
  const currentMealCarbs = currentMealItems.reduce((acc, i) => {
    const base = i.baseCarbs !== undefined ? i.baseCarbs : i.carbs;
    return acc + ((base || 0) * (i.quantity || 1));
  }, 0);
  const currentMealFat = currentMealItems.reduce((acc, i) => {
    const base = i.baseFat !== undefined ? i.baseFat : i.fat;
    return acc + ((base || 0) * (i.quantity || 1));
  }, 0);

  const categories = ['All', 'Carbs', 'Protein', 'Dairy', 'Fitness', 'Meals', 'Veggies'];

  const filteredFoods = foodCatalog.filter((food) => {
    const matchCat = foodCategory === 'All' || food.category?.toLowerCase() === foodCategory.toLowerCase();
    const matchSearch = !foodSearch || 
      food.name.toLowerCase().includes(foodSearch.toLowerCase()) || 
      food.serving?.toLowerCase().includes(foodSearch.toLowerCase()) ||
      food.subCategory?.toLowerCase().includes(foodSearch.toLowerCase());
    return matchCat && matchSearch;
  });

  const isToday = selectedDate === getTodayDateString();

  return (
    <div className="nutrition-page container">
      <div className="nutrition-header">
        <div>
          <h1>Nutrition</h1>
          <p className="nutrition-subtitle">Macronutrient targets, daily meal logging, and cafeteria meal optimization.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => setIsLoggingMeal(true)}>
            Log Meal
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* Daily Progress Ribbon */}
      <div className="nutrition-progress-card">
        <div className="card-header-row">
          <div>
            <h2>{isToday ? "Today's Summary" : `Summary for ${selectedDate}`}</h2>
            <span className="goal-indicator">{nutritionData?.personalized?.goal || 'General Fitness'} ({nutritionData?.personalized?.bodyWeightKg || 75} kg)</span>
          </div>

          {/* Day Navigation Controls */}
          <div className="date-navigator-bar">
            <button type="button" className="date-nav-btn" onClick={() => shiftDate(-1)} title="Previous Day">
              ◀ Prev
            </button>
            <button
              type="button"
              className={`date-nav-btn ${isToday ? 'active-today' : ''}`}
              onClick={() => handleDateChange(getTodayDateString())}
            >
              Today
            </button>
            <button type="button" className="date-nav-btn" onClick={() => shiftDate(1)} title="Next Day">
              Next ▶
            </button>
            <input
              type="date"
              className="date-picker-input"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
            />
            <button className="btn btn-secondary btn-sm" onClick={() => setIsLoggingMeal(true)} style={{ marginLeft: '0.25rem' }}>
              + Add Entry
            </button>
          </div>
        </div>

        <div className="macro-progress-grid">
          <div className="macro-bar-card calories">
            <div className="macro-bar-top">
              <span className="macro-title">Calories</span>
              <span className="macro-numbers">{dailyTotals.calories} / {targetCalories} kcal</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill fill-cal"
                style={{ width: `${Math.min(100, Math.round((dailyTotals.calories / targetCalories) * 100))}%` }}
              ></div>
            </div>
            <span className="macro-pct">{Math.round((dailyTotals.calories / targetCalories) * 100)}% of goal</span>
          </div>

          <div className="macro-bar-card protein">
            <div className="macro-bar-top">
              <span className="macro-title">Protein</span>
              <span className="macro-numbers">{Math.round(dailyTotals.protein)} / {targetProtein}g</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill fill-pro"
                style={{ width: `${Math.min(100, Math.round((dailyTotals.protein / targetProtein) * 100))}%` }}
              ></div>
            </div>
            <span className="macro-pct">{Math.round((dailyTotals.protein / targetProtein) * 100)}% of goal</span>
          </div>

          <div className="macro-bar-card carbs">
            <div className="macro-bar-top">
              <span className="macro-title">Carbohydrates</span>
              <span className="macro-numbers">{Math.round(dailyTotals.carbs)} / {targetCarbs}g</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill fill-carb"
                style={{ width: `${Math.min(100, Math.round((dailyTotals.carbs / targetCarbs) * 100))}%` }}
              ></div>
            </div>
            <span className="macro-pct">{Math.round((dailyTotals.carbs / targetCarbs) * 100)}% of goal</span>
          </div>

          <div className="macro-bar-card fats">
            <div className="macro-bar-top">
              <span className="macro-title">Fats</span>
              <span className="macro-numbers">{Math.round(dailyTotals.fat)} / {targetFat}g</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill fill-fat"
                style={{ width: `${Math.min(100, Math.round((dailyTotals.fat / targetFat) * 100))}%` }}
              ></div>
            </div>
            <span className="macro-pct">{Math.round((dailyTotals.fat / targetFat) * 100)}% of goal</span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="nutrition-two-col">
        {/* Left Column: Today's Logged Meals */}
        <div className="logged-meals-section">
          <div className="section-title-row">
            <h2>Logged Meals ({loggedMeals.length})</h2>
          </div>

          {loggedMeals.length === 0 ? (
            <div className="empty-meals-card">
              <p>No meals recorded for today yet.</p>
              <button className="btn btn-secondary btn-sm" onClick={() => setIsLoggingMeal(true)}>
                Log First Meal
              </button>
            </div>
          ) : (
            <div className="meals-timeline">
              {loggedMeals.map((meal) => (
                <div key={meal._id} className="meal-card">
                  <div className="meal-card-top">
                    <div>
                      <h3 className="meal-name">{meal.mealName}</h3>
                      <span className="meal-time">{new Date(meal.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="meal-macros-badge">
                      <span className="meal-cal">{meal.totalCalories} kcal</span>
                      <span className="meal-pro">{meal.totalProtein}g P</span>
                      <button
                        type="button"
                        className="delete-meal-btn"
                        onClick={() => handleDeleteMeal(meal._id)}
                        title="Delete meal entry"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="meal-items-list">
                    {meal.items?.map((item, idx) => (
                      <div key={idx} className="meal-item-row">
                        <span className="item-name">{item.foodName} {item.quantity > 1 ? `× ${item.quantity}` : ''}</span>
                        <span className="item-portion">{item.portion}</span>
                        <span className="item-stats">{item.calories} kcal • {item.protein}g P</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: College Mess / Cafeteria Assistant */}
        <div className="mess-assistant-section">
          <div className="section-title-row">
            <h2>Cafeteria & Mess Assistant</h2>
            <span className="badge-subtle">Smart Meal Composer</span>
          </div>

          <div className="mess-card">
            <p className="mess-intro">
              Select what's being served today in your dining hall or describe your meal. Arc estimates macro composition and optimizes for your daily protein target.
            </p>

            <form onSubmit={handleCustomTextSubmit} className="mess-text-form">
              <input
                type="text"
                placeholder="e.g. 3 idlis and sambar, 2 rotis & dal..."
                value={messCustomText}
                onChange={(e) => setMessCustomText(e.target.value)}
                className="mess-input"
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={messLoading}>
                {messLoading ? 'Analyzing...' : 'Analyze Meal'}
              </button>
            </form>

            <div className="mess-quick-select">
              <span className="quick-select-label">Or quick-select available items:</span>
            </div>

            <div className="mess-chips-grid">
              {['Rice', 'Roti', 'Dal', 'Paneer', 'Curd', 'Eggs', 'Chicken', 'Sambar', 'Idli', 'Dosa', 'Chole', 'Rajma'].map((food) => {
                const isSelected = selectedMessFoods.includes(food);
                return (
                  <button
                    key={food}
                    type="button"
                    className={`mess-chip ${isSelected ? 'selected' : ''}`}
                    onClick={() => toggleMessFood(food)}
                  >
                    {food}
                  </button>
                );
              })}
            </div>

            {messLoading ? (
              <div className="mess-loading">Calculating meal nutrition...</div>
            ) : (messResult?.recommendation || messResult?.mealPlan) ? (() => {
              const rec = messResult.recommendation || messResult.mealPlan;
              const totalCal = rec.totalCalories || rec.estimatedTotals?.calories || 0;
              const totalPro = rec.totalProteinGrams || rec.estimatedTotals?.proteinGrams || 0;
              const items = rec.items || [];

              return (
                <div className="mess-output-box">
                  <div className="mess-output-header">
                    <div>
                      <h4>Estimated Nutrition Breakdown</h4>
                      <span className="mps-tag">Optimized for Muscle Protein Synthesis</span>
                    </div>
                    <div className="mess-plate-macros">
                      <span>{Math.round(totalCal)} kcal</span>
                      <strong>{Math.round(totalPro)}g Protein</strong>
                    </div>
                  </div>

                  <div className="mess-items-preview">
                    {items.map((item, idx) => (
                      <div key={idx} className="mess-plate-item">
                        <span className="m-name">{item.foodName} {item.quantity > 1 ? `(${item.quantity}×)` : ''}</span>
                        <span className="m-portion">{item.suggestedPortion || item.portion || `${item.calories || item.estimatedCalories} kcal`}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mess-coaching-tip">
                    <p>{messResult.coachingTip || messResult.actionableTips?.[1] || 'Distribute your protein intake evenly across meals for optimal recovery.'}</p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={handleLogMessRecommendation}
                  >
                    Log This Meal to Today's Tracker
                  </button>
                </div>
              );
            })() : null}
          </div>
        </div>
      </div>

      {/* Meal Logger Modal */}
      {isLoggingMeal && (
        <div className="meal-modal-overlay" onClick={() => setIsLoggingMeal(false)}>
          <div className="meal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Log Meal Entry</h2>
              <button className="close-btn" onClick={() => setIsLoggingMeal(false)}>✕</button>
            </div>

            <div className="meal-type-selector">
              {['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Post-Workout'].map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`meal-type-btn ${mealType === type ? 'active' : ''}`}
                  onClick={() => setMealType(type)}
                >
                  {type}
                </button>
              ))}
            </div>

            {/* Added Items in Current Session */}
            <div className="current-meal-summary">
              <div className="current-summary-header">
                <h3>Selected Items ({currentMealItems.length})</h3>
                <div className="current-totals">
                  <span>{Math.round(currentMealCalories)} kcal</span>
                  <strong>{Math.round(currentMealProtein * 10) / 10}g P</strong>
                  <span>{Math.round(currentMealCarbs * 10) / 10}g C</span>
                  <span>{Math.round(currentMealFat * 10) / 10}g F</span>
                </div>
              </div>

              {currentMealItems.length === 0 ? (
                <p className="no-items-note">Select food items from the catalog below (macros auto-fill) or add a custom item.</p>
              ) : (
                <div className="current-items-list">
                  {currentMealItems.map((item, idx) => {
                    const itemQty = item.quantity || 1;
                    const baseCal = item.baseCalories !== undefined ? item.baseCalories : item.calories;
                    const basePro = item.baseProtein !== undefined ? item.baseProtein : item.protein;
                    const baseCarb = item.baseCarbs !== undefined ? item.baseCarbs : item.carbs;
                    const baseFat = item.baseFat !== undefined ? item.baseFat : item.fat;

                    const scaledCal = Math.round((baseCal || 0) * itemQty);
                    const scaledPro = Math.round((basePro || 0) * itemQty * 10) / 10;
                    const scaledCarbs = Math.round((baseCarb || 0) * itemQty * 10) / 10;
                    const scaledFat = Math.round((baseFat || 0) * itemQty * 10) / 10;

                    return (
                      <div key={idx} className="current-item-row">
                        <div className="item-info">
                          <span className="name">{item.foodName}</span>
                          <span className="portion">
                            {itemQty} × {item.baseServing || item.portion}
                          </span>
                          <span className="item-macros-detail">
                            {scaledCal} kcal • {scaledPro}g P • {scaledCarbs}g C • {scaledFat}g F
                          </span>
                        </div>
                        <div className="qty-controls">
                          <button type="button" onClick={() => handleUpdateItemQuantity(idx, -1)} title="Decrease">-</button>
                          <span className="qty-val">{itemQty}</span>
                          <button type="button" onClick={() => handleUpdateItemQuantity(idx, 1)} title="Increase">+</button>
                        </div>
                        <span className="item-cal">{scaledCal} kcal</span>
                        <button
                          type="button"
                          className="remove-item-btn"
                          onClick={() => handleUpdateItemQuantity(idx, -99)}
                          title="Remove item"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Food Selector Catalog */}
            <div className="food-catalog-section">
              <div className="catalog-header-row">
                <h4>Food Catalog ({filteredFoods.length} items)</h4>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => setShowCustomFoodForm(!showCustomFoodForm)}
                >
                  {showCustomFoodForm ? 'Hide Custom Food' : '+ Add Custom Food'}
                </button>
              </div>

              {/* Food Search & Category Filter */}
              <div className="food-filter-bar">
                <input
                  type="text"
                  placeholder="Search food (e.g. Chicken, Rice, Paneer, Dosa, Whey)..."
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  className="food-search-input"
                />
                <div className="food-cat-chips">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`cat-chip ${foodCategory === cat ? 'active' : ''}`}
                      onClick={() => setFoodCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {showCustomFoodForm && (
                <form onSubmit={handleAddCustomFoodSubmit} className="custom-food-form">
                  <div className="custom-form-grid">
                    <input
                      type="text"
                      placeholder="Food Name (e.g. Protein Bar)"
                      required
                      value={customItem.foodName}
                      onChange={(e) => setCustomItem({ ...customItem, foodName: e.target.value })}
                    />
                    <input
                      type="text"
                      placeholder="Portion (e.g. 1 bar / 60g)"
                      value={customItem.portion}
                      onChange={(e) => setCustomItem({ ...customItem, portion: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Calories"
                      required
                      value={customItem.calories}
                      onChange={(e) => setCustomItem({ ...customItem, calories: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Protein (g)"
                      required
                      value={customItem.protein}
                      onChange={(e) => setCustomItem({ ...customItem, protein: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Carbs (g)"
                      value={customItem.carbs}
                      onChange={(e) => setCustomItem({ ...customItem, carbs: e.target.value })}
                    />
                    <input
                      type="number"
                      placeholder="Fat (g)"
                      value={customItem.fat}
                      onChange={(e) => setCustomItem({ ...customItem, fat: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-secondary btn-xs">+ Add Custom Item to Meal</button>
                </form>
              )}

              <div className="food-chips-grid">
                {filteredFoods.map((food) => (
                  <button
                    key={food._id || food.name}
                    type="button"
                    className="food-chip-card"
                    onClick={() => handleAddFoodToMeal(food)}
                    title={`Click to add ${food.name} (${food.serving}) — ${food.calories} kcal, ${food.protein}g P`}
                  >
                    <span className="fc-name">{food.name}</span>
                    <span className="fc-serving">{food.serving}</span>
                    <span className="fc-details">{food.calories} kcal • {food.protein}g P • {food.carbs}g C • {food.fat}g F</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setIsLoggingMeal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={currentMealItems.length === 0}
                onClick={handleSaveMeal}
              >
                Save {mealType} ({Math.round(currentMealCalories)} kcal)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
