const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

/**
 * @desc    Register a new user account
 * @route   POST /api/auth/register
 * @access  Public
 */
exports.register = async (req, res, next) => {
  try {
    const {
      name,
      username,
      email,
      password,
      confirmPassword,
      age,
      gender,
      height,
      weight,
      goal,
      experience,
      daysPerWeek,
      equipment,
      diet,
      dietaryRestrictions,
      healthConstraints
    } = req.body;

    const chosenUsername = (username || name || '').trim().toLowerCase();
    const displayName = (name || username || 'Athlete').trim();
    const chosenEmail = (email || (chosenUsername.includes('@') ? chosenUsername : `${chosenUsername}@arcfitness.local`)).trim().toLowerCase();

    if (!chosenUsername) {
      return res.status(400).json({ success: false, message: 'Username is required' });
    }

    if (!password) {
      return res.status(400).json({ success: false, message: 'Password is required' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    // Check username and email uniqueness
    const existingUser = await User.findOne({
      $or: [
        { username: chosenUsername },
        { email: chosenEmail }
      ]
    });

    if (existingUser) {
      if (existingUser.username === chosenUsername) {
        return res.status(400).json({ success: false, message: 'Username already taken.' });
      }
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    const user = await User.create({
      name: displayName,
      username: chosenUsername,
      email: chosenEmail,
      password,
      age: age ? Number(age) : 25,
      gender: gender || 'Prefer not to say',
      height: height ? Number(height) : 175,
      weight: weight ? Number(weight) : 75,
      goal: goal || 'General Fitness',
      experience: experience || 'Beginner',
      daysPerWeek: daysPerWeek ? Number(daysPerWeek) : 3,
      equipment: Array.isArray(equipment) && equipment.length > 0 ? equipment : ['Full Gym'],
      diet: diet || 'No Preference',
      dietaryRestrictions: dietaryRestrictions || '',
      healthConstraints: healthConstraints || {}
    });

    const token = generateToken(user._id);

    // Return sanitized user
    const sanitizedUser = user.toObject();
    delete sanitizedUser.password;
    sanitizedUser.id = sanitizedUser._id.toString();

    res.status(201).json({
      success: true,
      token,
      user: sanitizedUser
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Username already taken.'
      });
    }
    next(err);
  }
};

/**
 * @desc    Log in with username or email and password
 * @route   POST /api/auth/login
 * @access  Public
 */
exports.login = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    const identifier = (username || email || '').trim().toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Invalid username or password.' });
    }

    const user = await User.findOne({
      $or: [
        { username: identifier },
        { email: identifier }
      ]
    }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    const token = generateToken(user._id);

    const sanitizedUser = user.toObject();
    delete sanitizedUser.password;
    sanitizedUser.id = sanitizedUser._id.toString();

    res.status(200).json({
      success: true,
      token,
      user: sanitizedUser
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get current authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private (Protected)
 */
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      user
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Update user health & safety constraints
 * @route   PUT /api/auth/health-constraints
 * @access  Private (Protected)
 */
exports.updateHealthConstraints = async (req, res, next) => {
  try {
    const userId = req.user ? req.user._id : req.body.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const { healthConstraints } = req.body;
    const user = await User.findByIdAndUpdate(
      userId,
      { healthConstraints: healthConstraints || {} },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Health constraints updated successfully',
      healthConstraints: user.healthConstraints
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Logout (Client simply discards JWT)
 * @route   POST /api/auth/logout
 * @access  Public
 */
exports.logout = (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};
