const mongoose = require('mongoose');
const http = require('http');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

dotenv.config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const KnowledgeChunk = require('./models/KnowledgeChunk');
const chunkingService = require('./services/chunkingService');
const embeddingService = require('./services/embeddingService');
const retrievalService = require('./services/retrievalService');
const aiService = require('./services/aiService');
const errorHandler = require('./middleware/errorHandler');

async function runDay4Tests() {
  console.log('======================================================');
  console.log('⚡ Starting Arc Day 4 RAG & Vector Retrieval Test Suite');
  console.log('======================================================\n');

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
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  await mongoose.connect(mongoUri);
  console.log(`Connected to MongoDB for Day 4 test suite.\n`);

  // Setup test Express app
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/health', require('./routes/health'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/ai', require('./routes/ai'));
  app.use(errorHandler);

  const server = http.createServer(app);
  const TEST_PORT = 5098;
  await new Promise(resolve => server.listen(TEST_PORT, resolve));
  console.log(`Test server running on port ${TEST_PORT}.\n`);

  const BASE_URL = `http://localhost:${TEST_PORT}/api`;

  async function apiCall(endpoint, method = 'GET', body = null) {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : null
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch(e) {
      console.error(`Failed to parse JSON from ${endpoint} (Status ${res.status}):`, text);
      throw e;
    }
    return { status: res.status, data };
  }

  try {
    // ----------------------------------------------------
    // Test Group 1: Knowledge Base Documents & Integrity
    // ----------------------------------------------------
    console.log('--- Test Group 1: Knowledge Base Document Integrity ---');
    const knowledgeRoot = path.join(__dirname, 'data/knowledge');
    const categories = ['training', 'nutrition', 'recovery', 'safety'];
    
    for (const cat of categories) {
      const catDir = path.join(knowledgeRoot, cat);
      assert(fs.existsSync(catDir), `Knowledge category directory exists: ${cat}`);
      const files = fs.readdirSync(catDir).filter(f => f.endsWith('.json'));
      assert(files.length >= 2, `Category "${cat}" contains >= 2 evidence documents (found ${files.length})`);
    }

    const sampleDocPath = path.join(knowledgeRoot, 'training/progressive-overload.json');
    const sampleDoc = JSON.parse(fs.readFileSync(sampleDocPath, 'utf-8'));
    assert(!!sampleDoc.title && !!sampleDoc.category && !!sampleDoc.topic && !!sampleDoc.content, 'Sample doc has all required metadata fields');
    assert(!!sampleDoc.source && !!sampleDoc.sourceUrl, 'Sample doc includes verifiable scientific source and sourceUrl');

    // ----------------------------------------------------
    // Test Group 2: Chunking Service Unit Tests
    // ----------------------------------------------------
    console.log('\n--- Test Group 2: Document Chunking Service ---');
    const testText = 'First sentence here. Second sentence here! Third sentence here? Fourth sentence here.';
    const sentences = chunkingService.splitIntoSentences(testText);
    assert(sentences.length === 4, 'splitIntoSentences correctly breaks text on standard sentence boundaries');

    const longDoc = {
      title: 'Test Long Doc',
      category: 'training',
      topic: 'test_topic',
      source: 'Test Source (2024)',
      sourceUrl: 'https://example.com/study',
      content: 'Sentence 1 is long and detailed. Sentence 2 has more fitness facts. Sentence 3 provides recovery info. Sentence 4 provides load progression. Sentence 5 has nutrition info. Sentence 6 discusses rest.'
    };

    const chunks = chunkingService.chunkDocument(longDoc, { maxChunkChars: 100, overlapSentences: 1 });
    assert(chunks.length > 1, `chunkDocument creates multiple chunks for long texts (${chunks.length} chunks)`);
    assert(chunks[0].metadata.title === 'Test Long Doc', 'Chunks preserve original document title');
    assert(chunks[0].metadata.category === 'training', 'Chunks preserve category');
    assert(chunks[0].metadata.chunkIndex === 0 && chunks[0].metadata.totalChunks === chunks.length, 'Chunks contain chunkIndex and totalChunks');

    // ----------------------------------------------------
    // Test Group 3: Embedding Service & Vector Math
    // ----------------------------------------------------
    console.log('\n--- Test Group 3: Embeddings & Vector Similarity ---');
    const vecA = await embeddingService.generateEmbedding('Progressive overload in strength training');
    assert(Array.isArray(vecA) && vecA.length === 768, 'generateEmbedding returns 768-dimensional float vector');

    const vecB = await embeddingService.generateEmbedding('Progressive overload in strength training');
    const selfSim = embeddingService.cosineSimilarity(vecA, vecB);
    assert(Math.abs(selfSim - 1.0) < 0.0001, 'cosineSimilarity of identical vector equals 1.0000');

    const zeroVec = new Array(768).fill(0);
    const zeroSim = embeddingService.cosineSimilarity(vecA, zeroVec);
    assert(zeroSim === 0, 'cosineSimilarity of zero vector equals 0.0000');

    // ----------------------------------------------------
    // Test Group 4: MongoDB Knowledge Store Verification
    // ----------------------------------------------------
    console.log('\n--- Test Group 4: MongoDB Knowledge Chunks Collection ---');
    const totalChunksInDB = await KnowledgeChunk.countDocuments();
    assert(totalChunksInDB >= 30, `MongoDB contains >= 30 indexed knowledge chunks (found ${totalChunksInDB})`);

    const chunkDoc = await KnowledgeChunk.findOne({});
    assert(chunkDoc && Array.isArray(chunkDoc.embedding) && chunkDoc.embedding.length === 768, 'Stored MongoDB chunks have 768-dimension embeddings');
    assert(!!chunkDoc.metadata.category && !!chunkDoc.metadata.topic, 'Stored MongoDB chunks have indexed metadata');

    // ----------------------------------------------------
    // Test Group 5: RAG Semantic Retrieval Benchmark
    // ----------------------------------------------------
    console.log('\n--- Test Group 5: Semantic Retrieval Benchmark Evaluation ---');
    
    const benchmarkQuestions = [
      {
        question: 'What is progressive overload?',
        expectedTopic: 'progressive_overload',
        expectedCategory: 'training'
      },
      {
        question: 'How much protein do lifters need?',
        expectedTopic: 'protein',
        expectedCategory: 'nutrition'
      },
      {
        question: 'How long should I rest between sets?',
        expectedTopic: 'rest_periods',
        expectedCategory: 'training'
      },
      {
        question: 'What is a calorie deficit?',
        expectedTopic: 'energy_balance',
        expectedCategory: 'nutrition'
      },
      {
        question: 'How important is sleep for recovery?',
        expectedTopic: 'sleep',
        expectedCategory: 'recovery'
      }
    ];

    for (const testCase of benchmarkQuestions) {
      const results = await retrievalService.retrieveRelevantKnowledge(testCase.question, { topK: 3, threshold: 0.15 });
      assert(results.length > 0, `Query "${testCase.question}" retrieved matching chunks`);
      const topMatch = results[0];
      const matchesTopicOrCat = topMatch.topic === testCase.expectedTopic || topMatch.category === testCase.expectedCategory;
      assert(matchesTopicOrCat, `Query "${testCase.question}" top match is relevant ([${topMatch.category}] ${topMatch.title} / topic: ${topMatch.topic})`);
      assert(typeof topMatch.similarity === 'number' && topMatch.similarity > 0, `Retrieved chunk includes valid similarity score (${topMatch.similarity?.toFixed(3)})`);
    }

    // Irrelevant query test
    const irrelevantQuery = 'What is the capital of France?';
    const irrelevantResults = await retrievalService.retrieveRelevantKnowledge(irrelevantQuery, { topK: 3, threshold: 0.15 });
    assert(irrelevantResults.length === 0, `Irrelevant query "${irrelevantQuery}" returns 0 chunks above relevance threshold`);

    // ----------------------------------------------------
    // Test Group 6: Prompt Construction & Source Attribution
    // ----------------------------------------------------
    console.log('\n--- Test Group 6: Context Assembly & Grounding ---');
    const dummyUser = {
      name: 'Elena Rostova',
      age: 27,
      height: 168,
      weight: 60,
      goal: 'Fat Loss',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Dumbbells', 'Barbell'],
      diet: 'High Protein',
      dietaryRestrictions: 'None'
    };

    const retrievedDummy = [
      {
        title: 'Protein Intake for Resistance Training',
        category: 'nutrition',
        topic: 'protein',
        source: 'Morton et al. (2018)',
        sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
        content: 'Consume 1.6 to 2.2 g/kg protein daily.',
        similarity: 0.88
      },
      {
        title: 'Protein Intake for Resistance Training',
        category: 'nutrition',
        topic: 'protein',
        source: 'Morton et al. (2018)',
        sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
        content: 'Distribute protein across 3-5 meals.',
        similarity: 0.82
      }
    ];

    const formattedContext = retrievalService.formatRetrievedContext(retrievedDummy);
    assert(formattedContext.includes('Protein Intake for Resistance Training'), 'formatRetrievedContext formats chunk title');
    assert(formattedContext.includes('Morton et al. (2018)'), 'formatRetrievedContext formats source citation');

    const systemPrompt = aiService.buildSystemPrompt(dummyUser, retrievedDummy);
    assert(systemPrompt.includes('Elena Rostova'), 'System prompt retains user profile context');
    assert(systemPrompt.includes('Retrieved Fitness & Nutrition Knowledge'), 'System prompt injects retrieved evidence block');
    assert(systemPrompt.includes('Evidence-Based Grounding'), 'System prompt enforces grounding & anti-hallucination rules');

    const sources = aiService.extractSourceAttribution(retrievedDummy);
    assert(sources.length === 1, 'extractSourceAttribution deduplicates multiple chunks from the same document');
    assert(sources[0].title === 'Protein Intake for Resistance Training', 'Deduplicated source includes title');
    assert(sources[0].sourceUrl === 'https://pubmed.ncbi.nlm.nih.gov/28698222/', 'Deduplicated source includes sourceUrl');

    // ----------------------------------------------------
    // Test Group 7: API Endpoints & Controller Validation
    // ----------------------------------------------------
    console.log('\n--- Test Group 7: API Endpoints & RAG Integration ---');
    
    // Status endpoint
    const statusRes = await apiCall('/ai/status');
    assert(statusRes.status === 200, 'GET /api/ai/status returns 200');
    assert(statusRes.data.ragEnabled === true, 'GET /api/ai/status reports ragEnabled = true');
    assert(statusRes.data.knowledgeChunks >= 30, 'GET /api/ai/status reports active knowledge chunk count');

    // Health endpoint
    const healthRes = await apiCall('/health');
    assert(healthRes.status === 200 && healthRes.data.status === 'ok', 'GET /api/health returns 200 ok');

    // Create test user in DB
    const testUser = await User.create({
      name: 'RAG Test Athlete',
      age: 25,
      height: 175,
      weight: 70,
      goal: 'Muscle Gain',
      experience: 'Beginner',
      daysPerWeek: 3,
      equipment: ['Dumbbells'],
      diet: 'Vegetarian'
    });
    assert(!!testUser._id, `Created test user in MongoDB (${testUser._id})`);

    // Invalid chat calls
    const noUserRes = await apiCall('/ai/chat', 'POST', { message: 'How much protein?' });
    assert(noUserRes.status === 400 && noUserRes.data.error.includes('User ID is required'), 'POST /api/ai/chat rejects missing userId');

    const emptyMsgRes = await apiCall('/ai/chat', 'POST', { userId: testUser._id.toString(), message: '' });
    assert(emptyMsgRes.status === 400 && emptyMsgRes.data.error.includes('Message is required'), 'POST /api/ai/chat rejects empty message');

    const notFoundRes = await apiCall('/ai/chat', 'POST', { userId: new mongoose.Types.ObjectId().toString(), message: 'Hello' });
    assert(notFoundRes.status === 404, 'POST /api/ai/chat returns 404 for non-existent user');

    // Live or offline chat execution
    const isGeminiReady = require('./services/providers/llmProvider').isConfigured();
    if (!isGeminiReady) {
      const liveRes = await apiCall('/ai/chat', 'POST', {
        userId: testUser._id.toString(),
        message: 'What is progressive overload and how should I apply it?'
      });
      assert(liveRes.status === 500 && liveRes.data.error.includes('GEMINI_API_KEY'), 'POST /api/ai/chat returns clean 500 error when GEMINI_API_KEY is unset without leaking sensitive traces');
    } else {
      const liveRes = await apiCall('/ai/chat', 'POST', {
        userId: testUser._id.toString(),
        message: 'How much protein should I aim for daily?'
      });
      assert(liveRes.status === 200 && liveRes.data.success === true, 'POST /api/ai/chat responds successfully with live LLM');
      assert(Array.isArray(liveRes.data.sources) && liveRes.data.sources.length > 0, 'POST /api/ai/chat returns grounded source attributions');
      assert(liveRes.data.message.length > 20, 'POST /api/ai/chat returns personalized coaching message');
    }

    // Clean up test user
    await User.deleteOne({ _id: testUser._id });

    // ----------------------------------------------------
    // Test Group 8: Regression Testing (Day 2 User System)
    // ----------------------------------------------------
    console.log('\n--- Test Group 8: Day 2 User Profile System Regression ---');
    const createUserRes = await apiCall('/users', 'POST', {
      name: 'Regression User',
      age: 30,
      height: 182,
      weight: 85,
      goal: 'Strength',
      experience: 'Intermediate',
      daysPerWeek: 4,
      equipment: ['Barbell', 'Dumbbells', 'Squat Rack'],
      diet: 'High Protein'
    });
    assert(createUserRes.status === 201 && createUserRes.data.name === 'Regression User', 'POST /api/users creates new user profile');

    const regUserId = createUserRes.data._id;
    const getUserRes = await apiCall(`/users/${regUserId}`);
    assert(getUserRes.status === 200 && getUserRes.data.weight === 85, 'GET /api/users/:id retrieves user profile');

    const updateUserRes = await apiCall(`/users/${regUserId}`, 'PUT', { name: 'Regression User', weight: 83, goal: 'Fat Loss' });
    assert(updateUserRes.status === 200 && updateUserRes.data.weight === 83 && updateUserRes.data.goal === 'Fat Loss', 'PUT /api/users/:id updates profile stats');

    const deleteUserRes = await apiCall(`/users/${regUserId}`, 'DELETE');
    assert(deleteUserRes.status === 200, 'DELETE /api/users/:id removes profile cleanly');

    console.log('\n======================================================');
    console.log(`Results: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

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

runDay4Tests();
