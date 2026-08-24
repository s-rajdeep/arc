const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true,
    unique: true,
    index: true
  },
  category: {
    type: String,
    enum: ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full Body'],
    required: true,
    index: true
  },
  primaryMuscles: {
    type: [String],
    required: true
  },
  secondaryMuscles: {
    type: [String],
    default: []
  },
  equipment: {
    type: String,
    enum: ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Band', 'EZ-Bar', 'Other'],
    required: true,
    index: true
  },
  movementPattern: {
    type: String,
    enum: ['Horizontal Push', 'Horizontal Pull', 'Vertical Push', 'Vertical Pull', 'Squat', 'Hip Hinge', 'Lunge', 'Isolation', 'Carries / Core'],
    required: true
  },
  difficulty: {
    type: String,
    enum: ['Beginner', 'Intermediate', 'Advanced'],
    default: 'Beginner'
  },
  instructions: {
    type: String,
    default: ''
  },
  techniqueCues: {
    type: [String],
    default: []
  },
  safetyNotes: {
    type: String,
    default: ''
  },
  contraindications: {
    type: [String], // e.g. ["Lumbar Disc Herniation", "Shoulder Impingement", "Patellar Tendinopathy"]
    default: []
  },
  alternatives: {
    type: [String], // Names or IDs of substitute exercises
    default: []
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Exercise', exerciseSchema);
