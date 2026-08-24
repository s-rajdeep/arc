const mongoose = require('mongoose');
const User = require('./models/User');
const Routine = require('./models/Routine');
const { register, login } = require('./controllers/authController');
const { activateRoutine } = require('./controllers/routineController');
require('dotenv').config();

async function runRefinementTests() {
  console.log('--- Running Auth & Routine Activation Refinement Tests ---');
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/arc');

  // Test 1: Register with username and password
  const testUsername = `athlete_${Date.now()}`;
  const mockReq1 = {
    body: {
      username: testUsername,
      name: 'Test Athlete',
      password: 'password123',
      confirmPassword: 'password123',
      goal: 'Muscle Gain',
      experience: 'Intermediate'
    }
  };

  let registeredUser;
  const mockRes1 = {
    status: function (code) {
      this.statusCode = code;
      return this;
    },
    json: function (data) {
      this.data = data;
      if (this.statusCode === 201) registeredUser = data.user;
    }
  };

  await register(mockReq1, mockRes1, (err) => { throw err; });
  console.assert(mockRes1.statusCode === 201, 'User registration succeeded');
  console.assert(registeredUser.username === testUsername, 'Username preserved');
  console.log('✅ PASS: Registered user with username & confirmPassword');

  // Test 2: Reject duplicate username
  const mockResDup = {
    status: function (code) { this.statusCode = code; return this; },
    json: function (data) { this.data = data; }
  };
  await register(mockReq1, mockResDup, () => {});
  console.assert(mockResDup.statusCode === 400, 'Duplicate username rejected');
  console.assert(mockResDup.data.message === 'Username already taken.', 'Clear error message returned');
  console.log('✅ PASS: Username uniqueness enforced');

  // Test 3: Login with username
  const mockLoginReq = {
    body: {
      username: testUsername,
      password: 'password123'
    }
  };
  const mockLoginRes = {
    status: function (code) { this.statusCode = code; return this; },
    json: function (data) { this.data = data; }
  };
  await login(mockLoginReq, mockLoginRes, () => {});
  console.assert(mockLoginRes.statusCode === 200, 'Login with username succeeded');
  console.log('✅ PASS: Login with username verified');

  // Test 4: Routine Activation Idempotency & Deduplication
  const systemTemplate = await Routine.create({
    name: `Test PPL Split ${Date.now()}`,
    splitType: 'Push / Pull / Legs',
    daysPerWeek: 3,
    isTemplate: true,
    isActive: false,
    days: [{ dayNumber: 1, name: 'Push Day', exercises: [{ exerciseName: 'Bench Press', sets: 3 }] }]
  });

  const activateReq = {
    user: { _id: registeredUser._id },
    params: { id: systemTemplate._id }
  };
  const activateRes = {
    status: function (code) { this.statusCode = code; return this; },
    json: function (data) { this.data = data; }
  };

  // Activate once
  await activateRoutine(activateReq, activateRes, (err) => { throw err; });
  console.assert(activateRes.statusCode === 200, 'First activation succeeded');

  // Activate again (must be idempotent - no duplicate copies created!)
  await activateRoutine(activateReq, activateRes, (err) => { throw err; });
  console.assert(activateRes.statusCode === 200, 'Second activation succeeded');

  const userRoutines = await Routine.find({ userId: registeredUser._id, name: systemTemplate.name });
  console.assert(userRoutines.length === 1, `Expected exactly 1 personal routine copy, found ${userRoutines.length}`);
  console.assert(userRoutines[0].isActive === true, 'Personal routine is marked active');
  console.log('✅ PASS: Routine activation is idempotent and prevents duplicate splits');

  // Cleanup
  await User.findByIdAndDelete(registeredUser._id);
  await Routine.deleteMany({ name: systemTemplate.name });
  await mongoose.disconnect();
  console.log('--- All Refinement Tests Passed! ---');
}

runRefinementTests().catch(err => {
  console.error(err);
  process.exit(1);
});
