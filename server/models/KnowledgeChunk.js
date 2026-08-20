const mongoose = require('mongoose');

/**
 * KnowledgeChunk Model
 * 
 * Stores chunked fitness and nutrition knowledge along with high-dimensional vector embeddings
 * for MongoDB Atlas Vector Search and cosine-similarity retrieval.
 */
const KnowledgeChunkSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: [true, 'Chunk content is required'],
      trim: true,
    },
    embedding: {
      type: [Number],
      required: [true, 'Vector embedding is required'],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length > 0;
        },
        message: 'Embedding must be a non-empty array of numbers',
      },
    },
    metadata: {
      title: {
        type: String,
        required: [true, 'Knowledge document title is required'],
        trim: true,
      },
      category: {
        type: String,
        required: [true, 'Category is required (training, nutrition, recovery, safety)'],
        enum: ['training', 'nutrition', 'recovery', 'safety', 'general'],
        index: true,
      },
      topic: {
        type: String,
        required: [true, 'Topic is required'],
        index: true,
      },
      source: {
        type: String,
        trim: true,
      },
      sourceUrl: {
        type: String,
        trim: true,
      },
      chunkIndex: {
        type: Number,
        default: 0,
      },
      totalChunks: {
        type: Number,
        default: 1,
      },
      docId: {
        type: String,
        index: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Helpful compound indexes
KnowledgeChunkSchema.index({ 'metadata.category': 1, 'metadata.topic': 1 });

module.exports = mongoose.model('KnowledgeChunk', KnowledgeChunkSchema);
