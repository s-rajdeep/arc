const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

const KnowledgeChunk = require('../models/KnowledgeChunk');
const chunkingService = require('../services/chunkingService');
const embeddingService = require('../services/embeddingService');

const KNOWLEDGE_DIR = path.join(__dirname, '../data/knowledge');

/**
 * Recursively scans directory to find all .json knowledge files.
 */
function findKnowledgeFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) {
    return fileList;
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findKnowledgeFiles(fullPath, fileList);
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      fileList.push(fullPath);
    }
  }

  return fileList;
}

/**
 * Main Ingestion Function
 */
async function runIngestion() {
  console.log('====================================================');
  console.log('⚡ Arc Knowledge Ingestion & Vector Indexing Engine');
  console.log('====================================================\n');

  const startTime = Date.now();

  // 1. Connect to MongoDB
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/arc';
  console.log(`Connecting to MongoDB at: ${mongoUri.replace(/:([^:@]{1,8})@/, ':****@')}`);
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB.\n');

  // 2. Discover files
  const files = findKnowledgeFiles(KNOWLEDGE_DIR);
  console.log(`Found ${files.length} knowledge document file(s) under ${KNOWLEDGE_DIR}:\n`);

  if (files.length === 0) {
    console.error('❌ No knowledge files found to ingest!');
    process.exit(1);
  }

  // 3. Load & validate docs
  const rawDocs = [];
  for (const filePath of files) {
    try {
      const rawContent = fs.readFileSync(filePath, 'utf-8');
      const doc = JSON.parse(rawContent);

      if (!doc.title || !doc.category || !doc.topic || !doc.content) {
        console.warn(`⚠️ Skipping invalid doc in ${path.basename(filePath)} (missing required fields)`);
        continue;
      }

      doc.docId = path.basename(filePath, '.json');
      rawDocs.push(doc);
      console.log(`  - [${doc.category.toUpperCase()}] ${doc.title} (${doc.topic})`);
    } catch (err) {
      console.error(`❌ Error parsing file ${filePath}:`, err.message);
    }
  }

  console.log(`\nSuccessfully loaded ${rawDocs.length} valid knowledge document(s).\n`);

  // 4. Chunk documents
  console.log('Chunking documents with sentence boundary awareness...');
  const allChunks = [];

  for (const doc of rawDocs) {
    const chunks = chunkingService.chunkDocument(doc, {
      maxChunkChars: 550,
      overlapSentences: 1
    });
    allChunks.push(...chunks);
  }

  console.log(`Created ${allChunks.length} semantic chunks from ${rawDocs.length} documents.\n`);

  // 5. Generate Vector Embeddings (with title and topic context for enhanced semantic resolution)
  console.log('Generating vector embeddings for chunks (using Google Gemini text-embedding-004 or deterministic fallback engine)...');
  const chunkTexts = allChunks.map(c => `${c.metadata.title}. Topic: ${c.metadata.topic}. ${c.content}`);
  const embeddings = await embeddingService.generateBatchEmbeddings(chunkTexts);

  if (embeddings.length !== allChunks.length) {
    throw new Error(`Embedding count mismatch: expected ${allChunks.length}, got ${embeddings.length}`);
  }

  // 6. Clear existing chunks to avoid uncontrolled duplicates
  console.log('\nResetting existing knowledge chunks in MongoDB...');
  const deleteResult = await KnowledgeChunk.deleteMany({});
  console.log(`Cleared ${deleteResult.deletedCount} old chunk(s).\n`);

  // 7. Insert new chunks with embeddings & metadata
  console.log('Storing chunks with vector embeddings into MongoDB...');
  const docsToInsert = allChunks.map((chunk, idx) => ({
    content: chunk.content,
    embedding: embeddings[idx],
    metadata: chunk.metadata
  }));

  const insertResult = await KnowledgeChunk.insertMany(docsToInsert);
  console.log(`Successfully stored ${insertResult.length} chunks in MongoDB collection "${KnowledgeChunk.collection.name}".\n`);

  // 8. Breakdown by category
  const categories = {};
  for (const chunk of allChunks) {
    const cat = chunk.metadata.category;
    categories[cat] = (categories[cat] || 0) + 1;
  }

  console.log('Ingestion Summary:');
  Object.entries(categories).forEach(([cat, count]) => {
    console.log(`  • ${cat}: ${count} chunks`);
  });

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n✨ Ingestion completed successfully in ${durationSec}s!`);
  console.log('====================================================\n');
}

// Execute if run directly
if (require.main === module) {
  runIngestion()
    .then(() => {
      mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Ingestion failed:', err);
      mongoose.disconnect();
      process.exit(1);
    });
}

module.exports = {
  runIngestion
};
