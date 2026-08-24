const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
      unique: true,
      index: true
    },
    category: {
      type: String,
      enum: ['Carbs', 'Protein', 'Dairy', 'Fitness', 'Meals', 'Veggies', 'General'],
      required: true,
      default: 'General',
      index: true
    },
    subCategory: {
      type: String,
      trim: true,
      default: ''
    },
    serving: {
      type: String,
      required: [true, 'Serving description is required'],
      trim: true
    },
    servingUnit: {
      type: String,
      default: 'serving',
      trim: true
    },
    servingWeightGrams: {
      type: Number,
      default: 100
    },
    calories: {
      type: Number,
      required: [true, 'Calories count is required'],
      min: 0
    },
    protein: {
      type: Number,
      required: [true, 'Protein amount is required'],
      min: 0
    },
    carbs: {
      type: Number,
      required: [true, 'Carbs amount is required'],
      min: 0
    },
    fat: {
      type: Number,
      required: [true, 'Fat amount is required'],
      min: 0
    },
    fiber: {
      type: Number,
      default: 0,
      min: 0
    },
    notes: {
      type: String,
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Food', foodSchema);
