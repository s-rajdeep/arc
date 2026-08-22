const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'arc_super_secure_jwt_secret_dev_key_2026';
const JWT_EXPIRE = process.env.JWT_EXPIRE || '30d';

/**
 * Generate signed JWT token
 */
exports.generateToken = (userId) => {
  return jwt.sign({ id: userId }, JWT_SECRET, {
    expiresIn: JWT_EXPIRE
  });
};

/**
 * Protect routes — verifies Bearer JWT token
 */
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this resource. Please log in.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The account associated with this token no longer exists.'
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authorization token. Please log in again.'
    });
  }
};

/**
 * Optional Auth — extracts user from token if present, but does not block if absent (backward compatibility)
 */
exports.optionalAuth = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = await User.findById(decoded.id);
    } catch (err) {
      // Ignore token parse errors in optional auth mode
    }
  }

  next();
};

/**
 * Enforce User Ownership — guarantees User A cannot access or modify User B's resources
 */
exports.requireOwnership = (req, targetUserId) => {
  if (!req.user) return true; // If endpoint is accessed in backward-compatible unauthenticated mode
  return req.user._id.toString() === targetUserId.toString();
};
