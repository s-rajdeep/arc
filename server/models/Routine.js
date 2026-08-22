const mongoose = require('mongoose');

const routineExerciseSchema = new mongoose.Schema({
  exerciseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exercise'
  },
  exerciseName: {
    type: String,
    required: [true, 'Exercise name is required']
  },
  sets: {
    type: Number,
    required: true,
    min: [1, 'Must have at least 1 set'],
    default: 3
  },
  targetReps: {
    type: String,
    required: true,
    default: '8-12'
  },
  restSeconds: {
    type: Number,
    default: 90
  },
  notes: {
    type: String,
    default: ''
  }
}, { _id: false });

const routineDaySchema = new mongoose.Schema({
  dayNumber: {
    type: Number,
    required: true
  },
  name: {
    type: String,
    required: true // e.g. "Day 1 — Push (Chest, Shoulders, Triceps)"
  },
  targetMuscleGroups: {
    type: [String],
    default: []
  },
  exercises: [routineExerciseSchema]
}, { _id: false });

const routineSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true
  },
  name: {
    type: String,
    required: [true, 'Routine name is required'],
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  splitType: {
    type: String,
    enum: ['Push / Pull / Legs', 'Upper / Lower', 'Full Body', 'Arnold Split', 'Custom'],
    default: 'Custom'
  },
  daysPerWeek: {
    type: Number,
    min: 1,
    max: 7,
    default: 4
  },
  isTemplate: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: false
  },
  days: [routineDaySchema]
}, {
  timestamps: true
});

module.exports = mongoose.model('Routine', routineSchema);
