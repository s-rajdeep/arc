const User = require('../models/User');

// Validate user data on the server side
// Never rely solely on frontend validation
function validateUserData(data, isUpdate = false) {
  const errors = [];

  if (!isUpdate) {
    if (!data.name || data.name.trim().length === 0) {
      errors.push('Name is required');
    }
  } else {
    if (data.name !== undefined && (!data.name || data.name.trim().length === 0)) {
      errors.push('Name cannot be empty');
    }
  }

  if (data.age !== undefined && data.age !== null && data.age !== '') {
    const age = Number(data.age);
    if (isNaN(age) || age < 13 || age > 120) {
      errors.push('Age must be between 13 and 120');
    }
  }

  if (data.height !== undefined && data.height !== null && data.height !== '') {
    const height = Number(data.height);
    if (isNaN(height) || height < 50 || height > 300) {
      errors.push('Height must be between 50 and 300 cm');
    }
  }

  if (data.weight !== undefined && data.weight !== null && data.weight !== '') {
    const weight = Number(data.weight);
    if (isNaN(weight) || weight < 20 || weight > 500) {
      errors.push('Weight must be between 20 and 500 kg');
    }
  }

  if (data.daysPerWeek !== undefined && data.daysPerWeek !== null && data.daysPerWeek !== '') {
    const days = Number(data.daysPerWeek);
    if (isNaN(days) || days < 1 || days > 7) {
      errors.push('Training days must be between 1 and 7');
    }
  }

  const validGoals = ['Muscle Gain', 'Fat Loss', 'Maintenance', 'Strength', 'General Fitness', 'Endurance'];
  if (data.goal && !validGoals.includes(data.goal)) {
    errors.push('Invalid goal selection');
  }

  const validExperience = ['Beginner', 'Intermediate', 'Advanced'];
  if (data.experience && !validExperience.includes(data.experience)) {
    errors.push('Invalid experience level');
  }

  return errors;
}

// GET /api/users — Get all users
exports.getUsers = async (req, res, next) => {
  try {
    const users = await User.find();
    res.json(users);
  } catch (error) {
    next(error);
  }
};

// GET /api/users/:id — Get user by ID
exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    next(error);
  }
};

// POST /api/users — Create a new user
exports.createUser = async (req, res, next) => {
  try {
    // Server-side validation
    const errors = validateUserData(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(', '), errors });
    }

    const user = await User.create(req.body);
    res.status(201).json(user);
  } catch (error) {
    // Handle Mongoose validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ error: messages.join(', '), errors: messages });
    }
    next(error);
  }
};

// PUT /api/users/:id — Update a user
exports.updateUser = async (req, res, next) => {
  try {
    // Server-side validation
    const errors = validateUserData(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(', '), errors });
    }

    const user = await User.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: 'after',
      runValidators: true
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ error: messages.join(', '), errors: messages });
    }
    next(error);
  }
};

// DELETE /api/users/:id — Delete a user
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ message: 'User removed' });
  } catch (error) {
    next(error);
  }
};
