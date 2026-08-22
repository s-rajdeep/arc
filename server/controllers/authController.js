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
      email,
      password,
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

    if (!name) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email address already exists' });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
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
      healthConstraints: healthConstraints || {}
    });

    const token = generateToken(user._id);

    // Return sanitized user
    const sanitizedUser = user.toObject();
    delete sanitizedUser.password;

    res.status(201).json({
      success: true,
      token,
      user: sanitizedUser
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Log in with email and password
 * @route   POST /api/auth/login
 * @access  Public
 */
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = generateToken(user._id);

    const sanitizedUser = user.toObject();
    delete sanitizedUser.password;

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
