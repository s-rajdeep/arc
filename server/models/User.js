const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  username: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [30, 'Username cannot exceed 30 characters']
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    minlength: 6,
    select: false // Do not return password by default
  },
  age: {
    type: Number,
    min: [13, 'Must be at least 13 years old'],
    max: [120, 'Age must be realistic']
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Non-binary', 'Prefer not to say'],
    default: 'Prefer not to say'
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
    enum: ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness', 'Endurance'],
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
  },
  // Health & Safety Constraints (Feature 16)
  healthConstraints: {
    lowerBack: { type: Boolean, default: false },
    shoulder: { type: Boolean, default: false },
    knee: { type: Boolean, default: false },
    wrist: { type: Boolean, default: false },
    neck: { type: Boolean, default: false },
    elbow: { type: Boolean, default: false },
    ankle: { type: Boolean, default: false },
    injuries: [{
      bodyPart: { type: String, required: true }, // e.g. "Lower Back", "Shoulder", "Knee"
      description: { type: String },
      severity: { type: String, enum: ['Mild', 'Moderate', 'Severe'], default: 'Moderate' },
      restrictedMovements: [String] // e.g. ["Overhead Pressing", "Deep Squats", "Heavy Axial Loading"]
    }],
    diagnosedConditions: [{
      name: { type: String, required: true }, // e.g. "Lumbar Disc Herniation", "Patellar Tendinopathy", "Hypertension"
      notes: { type: String },
      contraindications: [String]
    }],
    medicalConditions: [String],
    movementLimitations: [String], // e.g. "Limited Shoulder Mobility", "Ankle Dorsiflexion restriction"
    precautions: [String],
    doctorClearance: { type: Boolean, default: true },
    notes: { type: String, default: '' }
  },
  activeRoutineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Routine',
    default: null
  }
}, {
  timestamps: true
});

// Encrypt password using bcrypt before saving if modified
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);


