const express = require('express');
const router = express.Router();
const { getUsers, getUserById, createUser, updateUser, deleteUser } = require('../controllers/userController');
const { optionalAuth, requireOwnership } = require('../middleware/auth');

router.route('/')
  .get(getUsers)
  .post(createUser);

router.route('/:id')
  .get(optionalAuth, getUserById)
  .put(optionalAuth, requireOwnership('id'), updateUser)
  .delete(optionalAuth, requireOwnership('id'), deleteUser);

module.exports = router;

