/**
 * Chunking Service
 * 
 * Splits knowledge documents into semantic, sentence-boundary aware chunks with configurable overlap.
 * Preserves complete source metadata across all generated chunks.
 */

/**
 * Splits text into sentences cleanly using standard punctuation markers.
 * 
 * @param {string} text 
 * @returns {Array<string>} List of sentences
 */
function splitIntoSentences(text) {
  if (!text || typeof text !== 'string') return [];
  // Match sentences ending in ., !, or ? while respecting numbers/acronyms
  const rawSentences = text
    .replace(/([.?!])\s+(?=[A-Z0-9])/g, '$1|~|')
    .split('|~|')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  return rawSentences;
}

/**
 * Chunks a single knowledge document into discrete chunks with metadata.
 * 
 * @param {Object} doc - Document object { title, category, topic, source, sourceUrl, content, docId }
 * @param {Object} [options]
 * @param {number} [options.maxChunkChars=500] - Target maximum characters per chunk
 * @param {number} [options.overlapSentences=1] - Number of sentences to overlap between chunks
 * @returns {Array<Object>} Array of chunk objects { content, metadata }
 */
function chunkDocument(doc, options = {}) {
  const maxChunkChars = options.maxChunkChars || 550;
  const overlapSentences = options.overlapSentences || 1;

  if (!doc || !doc.content || typeof doc.content !== 'string') {
    return [];
  }

  const cleanContent = doc.content.trim();
  const sentences = splitIntoSentences(cleanContent);

  // If document is short enough to fit comfortably in a single chunk, keep it intact
  if (cleanContent.length <= maxChunkChars || sentences.length <= 2) {
    return [
      {
        content: cleanContent,
        metadata: {
          title: doc.title,
          category: doc.category,
          topic: doc.topic,
          source: doc.source || '',
          sourceUrl: doc.sourceUrl || '',
          chunkIndex: 0,
          totalChunks: 1,
          docId: doc.docId || doc.topic || 'doc-1'
        }
      }
    ];
  }

  const rawChunks = [];
  let currentSentences = [];
  let currentLength = 0;

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    const sentenceLen = sentence.length + 1; // account for space

    if (currentLength + sentenceLen > maxChunkChars && currentSentences.length > 0) {
      // Finalize current chunk
      rawChunks.push(currentSentences.join(' '));

      // Calculate overlap: retain the last N sentences for context continuity
      const overlapStart = Math.max(0, currentSentences.length - overlapSentences);
      const overlap = currentSentences.slice(overlapStart);
      currentSentences = [...overlap, sentence];
      currentLength = currentSentences.reduce((acc, s) => acc + s.length + 1, 0);
    } else {
      currentSentences.push(sentence);
      currentLength += sentenceLen;
    }
  }

  if (currentSentences.length > 0) {
    const lastChunkText = currentSentences.join(' ');
    // Avoid creating a duplicate if last chunk matches previous
    if (rawChunks.length === 0 || rawChunks[rawChunks.length - 1] !== lastChunkText) {
      rawChunks.push(lastChunkText);
    }
  }

  const totalChunks = rawChunks.length;

  return rawChunks.map((chunkContent, idx) => ({
    content: chunkContent,
    metadata: {
      title: doc.title,
      category: doc.category,
      topic: doc.topic,
      source: doc.source || '',
      sourceUrl: doc.sourceUrl || '',
      chunkIndex: idx,
      totalChunks: totalChunks,
      docId: doc.docId || doc.topic || 'doc-1'
    }
  }));
}

module.exports = {
  splitIntoSentences,
  chunkDocument
};
