const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  age: { type: Number },
  height: { type: Number },
  weight: { type: Number },
  goal: { type: String },
  experience: { type: String },
  daysPerWeek: { type: Number },
  equipment: [{ type: String }],
  diet: { type: String }
}, {
  timestamps: true
});

module.exports = mongoose.model('User', userSchema);
