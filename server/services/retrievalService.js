const KnowledgeChunk = require('../models/KnowledgeChunk');
const embeddingService = require('./embeddingService');

/**
 * Retrieval Service
 * 
 * Performs vector similarity search over MongoDB knowledge base chunks.
 * Seamlessly supports MongoDB Atlas Vector Search ($vectorSearch aggregation)
 * with an automatic direct-collection cosine similarity fallback for local MongoDB environments.
 */

// Default configuration
const DEFAULT_TOP_K = 4;
const DEFAULT_SIMILARITY_THRESHOLD = 0.20; // Minimum cosine similarity to be deemed relevant

/**
 * Searches the MongoDB knowledge base for chunks most semantically relevant to a user query.
 * 
 * @param {string} query - User's natural language question
 * @param {Object} [options]
 * @param {number} [options.topK=4] - Number of top chunks to return
 * @param {number} [options.threshold=0.20] - Minimum cosine similarity score (0 to 1)
 * @param {string} [options.category] - Optional category filter (training, nutrition, recovery, safety)
 * @returns {Promise<Array<Object>>} Ranked relevant knowledge chunks with metadata and similarity scores
 */
async function retrieveRelevantKnowledge(query, options = {}) {
  if (!query || typeof query !== 'string' || query.trim().length === 0) {
    return [];
  }

  const topK = options.topK || DEFAULT_TOP_K;
  const threshold = typeof options.threshold === 'number' ? options.threshold : DEFAULT_SIMILARITY_THRESHOLD;
  const categoryFilter = options.category || null;

  // 1. Generate query embedding
  const queryEmbedding = await embeddingService.generateEmbedding(query);

  let results = [];

  // 2. Attempt MongoDB Atlas $vectorSearch first (if on Atlas with vector index)
  try {
    const vectorSearchStage = {
      $vectorSearch: {
        index: process.env.VECTOR_INDEX_NAME || 'vector_index',
        path: 'embedding',
        queryVector: queryEmbedding,
        numCandidates: topK * 10,
        limit: topK
      }
    };

    if (categoryFilter) {
      vectorSearchStage.$vectorSearch.filter = {
        'metadata.category': { $eq: categoryFilter }
      };
    }

    const pipeline = [
      vectorSearchStage,
      {
        $project: {
          content: 1,
          metadata: 1,
          score: { $meta: 'vectorSearchScore' }
        }
      }
    ];

    const atlasResults = await KnowledgeChunk.aggregate(pipeline);

    if (Array.isArray(atlasResults) && atlasResults.length > 0) {
      results = atlasResults.map(doc => ({
        content: doc.content,
        title: doc.metadata?.title || 'Fitness Knowledge',
        category: doc.metadata?.category || 'general',
        topic: doc.metadata?.topic || '',
        source: doc.metadata?.source || '',
        sourceUrl: doc.metadata?.sourceUrl || '',
        similarity: typeof doc.score === 'number' ? doc.score : 1.0
      }));
    }
  } catch (atlasErr) {
    // Expected on local standalone MongoDB community servers where $vectorSearch is not configured
    // Fall back smoothly to native collection scan with exact cosine similarity ranking
  }

  // 3. Fallback: Exact Cosine Similarity ranking over MongoDB collection
  if (results.length === 0) {
    const queryFilter = categoryFilter ? { 'metadata.category': categoryFilter } : {};
    const allChunks = await KnowledgeChunk.find(queryFilter).lean();

    if (!allChunks || allChunks.length === 0) {
      console.warn('[RAG Retrieval] Warning: Knowledge base in MongoDB is empty. Have you run "npm run ingest"?');
      return [];
    }

    // Compute exact cosine similarity against each stored chunk embedding
    const scoredChunks = allChunks.map(chunk => {
      const similarity = embeddingService.cosineSimilarity(queryEmbedding, chunk.embedding);
      return {
        content: chunk.content,
        title: chunk.metadata?.title || 'Fitness Knowledge',
        category: chunk.metadata?.category || 'general',
        topic: chunk.metadata?.topic || '',
        source: chunk.metadata?.source || '',
        sourceUrl: chunk.metadata?.sourceUrl || '',
        similarity: similarity
      };
    });

    // Sort by descending similarity and take topK
    scoredChunks.sort((a, b) => b.similarity - a.similarity);
    results = scoredChunks.slice(0, topK);
  }

  // 4. Apply similarity threshold filter to discard non-relevant matches
  const filteredResults = results.filter(r => r.similarity >= threshold);

  // 5. Development transparency logging
  console.log(`[RAG Retrieval] Query: "${query}" | Top matches (${filteredResults.length} / ${results.length} above threshold ${threshold}):`);
  filteredResults.forEach((r, idx) => {
    console.log(`  ${idx + 1}. [${r.category.toUpperCase()}] ${r.title} — score: ${r.similarity.toFixed(3)}`);
  });

  return filteredResults;
}

/**
 * Formats retrieved chunks into a clear, structured prompt context section for the LLM.
 * 
 * @param {Array<Object>} retrievedChunks 
 * @returns {string} Formatted context block for the system prompt
 */
function formatRetrievedContext(retrievedChunks) {
  if (!Array.isArray(retrievedChunks) || retrievedChunks.length === 0) {
    return 'No specific retrieved fitness knowledge matched this query. Rely on general evidence-based principles and user profile without claiming specific citations.';
  }

  const sections = retrievedChunks.map((chunk, index) => {
    const sourceInfo = chunk.source ? `\n   Source: ${chunk.source}` : '';
    const urlInfo = chunk.sourceUrl ? `\n   Source URL: ${chunk.sourceUrl}` : '';
    return `[Evidence Item ${index + 1}] Title: ${chunk.title} (Category: ${chunk.category})
   Content: ${chunk.content}${sourceInfo}${urlInfo}`;
  });

  return sections.join('\n\n');
}

module.exports = {
  retrieveRelevantKnowledge,
  formatRetrievedContext,
  DEFAULT_TOP_K,
  DEFAULT_SIMILARITY_THRESHOLD
};
