const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  age: {
    type: Number,
    min: [13, 'Must be at least 13 years old'],
    max: [120, 'Age must be realistic']
  },
  height: {
    type: Number,
    min: [50, 'Height must be at least 50 cm'],
    max: [300, 'Height must be realistic']
  },
  weight: {
    type: Number,
    min: [20, 'Weight must be at least 20 kg'],
    max: [500, 'Weight must be realistic']
  },
  goal: {
    type: String,
    enum: ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness'],
    default: 'General Fitness'
  },
  experience: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    default: 'Beginner'
  },
  daysPerWeek: {
    type: Number,
    min: [1, 'Must train at least 1 day per week'],
    max: [7, 'Cannot exceed 7 days per week'],
    default: 3
  },
  equipment: {
    type: [String],
    default: []
  },
  diet: {
    type: String,
    default: 'No Preference'
  },
  dietaryRestrictions: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
