const mongoose = require('mongoose');

const personalRecordSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  exerciseName: {
    type: String,
    required: true,
    index: true
  },
  exerciseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exercise'
  },
  heaviestWeightKg: {
    type: Number,
    default: 0
  },
  heaviestWeightReps: {
    type: Number,
    default: 0
  },
  bestEstimated1RMKg: {
    type: Number,
    default: 0
  },
  bestVolumeSetKg: {
    type: Number,
    default: 0
  },
  bestRepsCount: {
    type: Number,
    default: 0
  },
  bestRepsWeightKg: {
    type: Number,
    default: 0
  },
  achievedAt: {
    type: Date,
    default: Date.now
  },
  sessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'WorkoutSession'
  }
}, {
  timestamps: true
});

personalRecordSchema.index({ userId: 1, exerciseName: 1 }, { unique: true });

module.exports = mongoose.model('PersonalRecord', personalRecordSchema);
