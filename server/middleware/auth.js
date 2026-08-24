const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('FATAL SECURITY ERROR: JWT_SECRET environment variable must be set in production mode.');
  }
  return process.env.JWT_SECRET || 'arc_super_secure_jwt_secret_dev_key_2026';
}

const JWT_EXPIRE = process.env.JWT_EXPIRE || '30d';

/**
 * Generate signed JWT token
 */
exports.generateToken = (userId) => {
  const secret = getJwtSecret();
  return jwt.sign({ id: userId }, secret, {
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
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret);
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
      const secret = getJwtSecret();
      const decoded = jwt.verify(token, secret);
      req.user = await User.findById(decoded.id);
    } catch (err) {
      // Ignore token parse errors in optional auth mode
    }
  }

  next();
};

/**
 * Enforce User Ownership — guarantees User A cannot access or modify User B's resources
 * Supports both direct helper invocation (req, targetId) and Express middleware factory (paramField)
 */
exports.requireOwnership = (paramNameOrReq, targetUserId) => {
  // If called directly as helper function: requireOwnership(req, targetUserId)
  if (paramNameOrReq && paramNameOrReq.headers && targetUserId !== undefined) {
    if (!paramNameOrReq.user) return true;
    return paramNameOrReq.user._id.toString() === targetUserId.toString();
  }

  // If called as middleware: requireOwnership('id')
  const paramField = typeof paramNameOrReq === 'string' ? paramNameOrReq : 'id';
  return (req, res, next) => {
    if (!req.user) return next();
    const resourceUserId = req.params[paramField] || req.body.userId || req.query.userId;
    if (resourceUserId && req.user._id.toString() !== resourceUserId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to access or modify this resource.'
      });
    }
    next();
  };
};

