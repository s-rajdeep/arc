const mongoose = require('mongoose');

const mealFoodItemSchema = new mongoose.Schema({
  foodName: {
    type: String,
    required: [true, 'Food name is required'],
    trim: true
  },
  portion: {
    type: String,
    default: '1 serving',
    trim: true
  },
  quantity: {
    type: Number,
    default: 1,
    min: 0.1
  },
  calories: {
    type: Number,
    default: 0,
    min: 0
  },
  protein: {
    type: Number,
    default: 0,
    min: 0
  },
  carbs: {
    type: Number,
    default: 0,
    min: 0
  },
  fat: {
    type: Number,
    default: 0,
    min: 0
  },
  category: {
    type: String,
    default: 'general'
  }
});

const nutritionLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    mealName: {
      type: String,
      default: 'Meal',
      trim: true
    },
    items: [mealFoodItemSchema],
    totalCalories: {
      type: Number,
      default: 0,
      min: 0
    },
    totalProtein: {
      type: Number,
      default: 0,
      min: 0
    },
    totalCarbs: {
      type: Number,
      default: 0,
      min: 0
    },
    totalFat: {
      type: Number,
      default: 0,
      min: 0
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    date: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Compound index for user query by date
nutritionLogSchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model('Nutrition', nutritionLogSchema);
