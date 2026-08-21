const mongoose = require('mongoose');

const setLogSchema = new mongoose.Schema({
  setNumber: {
    type: Number,
    required: true,
    min: 1
  },
  weight: {
    type: Number,
    required: true,
    min: [0, 'Weight cannot be negative']
  },
  reps: {
    type: Number,
    required: true,
    min: [0, 'Reps cannot be negative']
  },
  completed: {
    type: Boolean,
    default: true
  }
}, { _id: false });

const exerciseLogSchema = new mongoose.Schema({
  exerciseName: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true
  },
  sets: {
    type: [setLogSchema],
    validate: [v => Array.isArray(v) && v.length > 0, 'Exercise log must contain at least 1 set']
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, { _id: false });

const workoutSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },
  workoutProgramId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkoutProgram'
  },
  workoutDayName: {
    type: String,
    required: [true, 'Workout day name is required'],
    trim: true
  },
  date: {
    type: Date,
    default: Date.now,
    index: true
  },
  durationMinutes: {
    type: Number,
    min: [0, 'Duration cannot be negative'],
    default: 45
  },
  exercises: {
    type: [exerciseLogSchema],
    validate: [v => Array.isArray(v) && v.length > 0, 'Workout session must contain at least 1 exercise']
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('WorkoutSession', workoutSessionSchema);
