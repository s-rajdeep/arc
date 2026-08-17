const mongoose = require('mongoose');

const nutritionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, default: Date.now },
  meals: [{ type: String }],
  totalCalories: { type: Number },
  totalProtein: { type: Number }
}, {
  timestamps: true
});

module.exports = mongoose.model('Nutrition', nutritionSchema);
