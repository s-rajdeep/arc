const express = require('express');
const router = express.Router();
const { register, login, getMe, updateHealthConstraints, logout } = require('../controllers/authController');
const { protect, optionalAuth } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.put('/health-constraints', optionalAuth, updateHealthConstraints);

module.exports = router;
