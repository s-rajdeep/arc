const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const User = require('./models/User');
const aiService = require('./services/aiService');
const errorHandler = require('./middleware/errorHandler');

async function runTests() {
  console.log('========================================');
  console.log('Starting Arc Day 3 Automated Test Suite');
  console.log('========================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failed++;
    }
  }

  // 1. Connect to MongoDB
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/arc');
  console.log('Connected to MongoDB.\n');

  // Setup test Express app
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/health', require('./routes/health'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/ai', require('./routes/ai'));
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(5099, resolve));
  console.log('Test server listening on port 5099.\n');

  const BASE_URL = 'http://localhost:5099/api';

  // Helper fetch function
  async function apiCall(endpoint, method = 'GET', body = null) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : null
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  try {
    // Test 1: Day 1 Health Check
    console.log('--- Test Group 1: Health & AI Status ---');
    const health = await apiCall('/health');
    assert(health.status === 200 && health.data.status === 'ok', 'GET /api/health returns 200 and status ok');

    const aiStatus = await apiCall('/ai/status');
    assert(aiStatus.status === 200 && aiStatus.data.service === 'Arc AI Coach', 'GET /api/ai/status returns AI coach service info');

    // Test 2: Unit Testing Context Formatting
    console.log('\n--- Test Group 2: User Context & Prompt Engineering ---');
    const sampleUser = {
      name: 'Sarah Connor',
      age: 29,
      height: 170,
      weight: 65,
      goal: 'Muscle Gain',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Dumbbells', 'Barbell', 'Pull-up Bar'],
      diet: 'High Protein',
      dietaryRestrictions: 'Lactose intolerant'
    };

    const contextStr = aiService.formatUserProfileContext(sampleUser);
    assert(contextStr.includes('Sarah Connor'), 'Context includes user name');
    assert(contextStr.includes('65 kg'), 'Context includes user weight');
    assert(contextStr.includes('Muscle Gain'), 'Context includes user goal');
    assert(contextStr.includes('4 days per week'), 'Context includes training frequency');
    assert(contextStr.includes('Dumbbells, Barbell, Pull-up Bar'), 'Context includes equipment');
    assert(contextStr.includes('Lactose intolerant'), 'Context includes dietary restrictions');

    const systemPrompt = aiService.buildSystemPrompt(sampleUser);
    assert(systemPrompt.includes('You are Arc'), 'System prompt defines Arc coaching persona');
    assert(systemPrompt.includes('Sarah Connor'), 'System prompt injects formatted user context');
    assert(systemPrompt.includes('NOT a medical doctor'), 'System prompt contains safety and medical disclaimers');

    // Test 3: Conversation History Truncation
    const testHistory = [
      { role: 'user', content: 'Msg 1' },
      { role: 'assistant', content: 'Reply 1' },
      { role: 'user', content: 'Msg 2' },
      { role: 'assistant', content: 'Reply 2' },
      { role: 'user', content: 'Msg 3' },
      { role: 'assistant', content: 'Reply 3' },
      { role: 'user', content: 'Msg 4' },
      { role: 'assistant', content: 'Reply 4' },
      { role: 'user', content: 'Msg 5' },
      { role: 'assistant', content: 'Reply 5' },
    ];
    const windowed = aiService.formatConversationHistory(testHistory, 4);
    assert(windowed.length === 4 && windowed[0].content === 'Msg 4', 'formatConversationHistory correctly windows recent messages');

    // Test 4: Database User & Profile API
    console.log('\n--- Test Group 3: User Database & Validation ---');
    let testUser = await User.findOne({ name: 'Day3 Test User' });
    if (!testUser) {
      testUser = await User.create({
        name: 'Day3 Test User',
        age: 26,
        height: 180,
        weight: 78,
        goal: 'Strength',
        experience: 'Beginner',
        daysPerWeek: 3,
        equipment: ['Full Gym'],
        diet: 'Vegetarian'
      });
    }
    assert(!!testUser._id, `Test user retrieved from MongoDB (ID: ${testUser._id})`);

    // Test 5: AI Chat Validation - Missing userId
    console.log('\n--- Test Group 4: AI Endpoint Validations ---');
    const noUserRes = await apiCall('/ai/chat', 'POST', { message: 'How much protein?' });
    assert(noUserRes.status === 400 && noUserRes.data.error.includes('User ID is required'), 'POST /api/ai/chat rejects missing userId with 400');

    // Test 6: AI Chat Validation - Empty Message
    const emptyMsgRes = await apiCall('/ai/chat', 'POST', { userId: testUser._id.toString(), message: '   ' });
    assert(emptyMsgRes.status === 400 && emptyMsgRes.data.error.includes('Message is required'), 'POST /api/ai/chat rejects empty message with 400');

    // Test 7: AI Chat Validation - Invalid ObjectId format
    const invalidIdRes = await apiCall('/ai/chat', 'POST', { userId: 'not-a-valid-id', message: 'Hello' });
    assert(invalidIdRes.status === 400 && invalidIdRes.data.error.includes('Invalid User ID format'), 'POST /api/ai/chat rejects malformed ObjectId with 400');

    // Test 8: AI Chat Validation - Non-existent User
    const nonExistentId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await apiCall('/ai/chat', 'POST', { userId: nonExistentId, message: 'Hello' });
    assert(notFoundRes.status === 404 && notFoundRes.data.error.includes('not found'), 'POST /api/ai/chat returns 404 for nonexistent user ID');

    // Test 9: Simulated LLM Execution / Error Handling
    console.log('\n--- Test Group 5: LLM Execution Flow ---');
    if (!process.env.GEMINI_API_KEY) {
      const unconfiguredRes = await apiCall('/ai/chat', 'POST', {
        userId: testUser._id.toString(),
        message: 'How should I structure my workouts?'
      });
      assert(unconfiguredRes.status === 500 && unconfiguredRes.data.error.includes('GEMINI_API_KEY'), 'POST /api/ai/chat returns clean 500 error message when GEMINI_API_KEY is unset without leaking sensitive stack traces');
    } else {
      const liveRes = await apiCall('/api/ai/chat', 'POST', {
        userId: testUser._id.toString(),
        message: 'What should I focus on to reach my goal?'
      });
      assert(liveRes.status === 200 && liveRes.data.success === true && typeof liveRes.data.message === 'string', 'POST /api/ai/chat executes personalized LLM response');
    }

    // Clean up test user
    await User.deleteOne({ _id: testUser._id });

    console.log('\n========================================');
    console.log(`Results: ${passed} Passed, ${failed} Failed`);
    console.log('========================================');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test runner threw error:', err);
    process.exit(1);
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runTests();
