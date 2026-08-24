const mongoose = require('mongoose');

const exerciseTargetSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true
  },
  sets: {
    type: Number,
    required: [true, 'Number of sets is required'],
    min: [1, 'Must have at least 1 set'],
    max: [20, 'Sets cannot exceed 20']
  },
  targetReps: {
    type: String,
    required: [true, 'Target reps range is required'],
    trim: true,
    default: '8-12'
  },
  restSeconds: {
    type: Number,
    min: [0, 'Rest seconds cannot be negative'],
    default: 90
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { _id: false });

const workoutDaySchema = new mongoose.Schema({
  dayNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 7
  },
  name: {
    type: String,
    required: [true, 'Workout day name is required'],
    trim: true
  },
  exercises: {
    type: [exerciseTargetSchema],
    validate: [v => Array.isArray(v) && v.length > 0, 'Each workout day must contain at least 1 exercise']
  }
}, { _id: false });

const workoutProgramSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  name: {
    type: String,
    required: [true, 'Program name is required'],
    trim: true
  },
  goal: {
    type: String,
    trim: true,
    default: 'General Fitness'
  },
  daysPerWeek: {
    type: Number,
    required: true,
    min: [1, 'Minimum 1 day per week'],
    max: [7, 'Maximum 7 days per week']
  },
  experience: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    default: 'Beginner'
  },
  equipment: {
    type: [String],
    default: []
  },
  source: {
    type: String,
    enum: ['AI', 'Manual', 'Template'],
    default: 'AI'
  },
  routineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Routine',
    default: null
  },
  days: {
    type: [workoutDaySchema],
    validate: [v => Array.isArray(v) && v.length > 0, 'Program must have at least 1 workout day']
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('WorkoutProgram', workoutProgramSchema);
