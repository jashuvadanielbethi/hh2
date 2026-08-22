import {
  loadAllDatasetRecords,
  NormalizedDatasetRecord,
  normalizeQueryForSearch,
} from "./datasetLoader.js";

export interface ScoredChunk {
  id: string;
  title: string;
  category: string;
  tags: string[];
  content: string;
  score: number;
  answerSnippet?: string;
  relevanceRank?: number;
}

// In-memory precomputed index structures
let vocabulary: string[] = [];
let vocabIndexMap: Map<string, number> = new Map();
let recordVectors: Map<string, number[]> = new Map();
let isIndexBuilt = false;

/**
 * Tokenizes multilingual text into normalized unigrams, bigrams, and Hindi/English stems.
 */
function tokenize(text: string): string[] {
  if (!text) return [];

  // Match English words and Indic/Devanagari character tokens
  const rawTokens = text
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F\u0C00-\u0C7F]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const tokens: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    const t = rawTokens[i];
    tokens.push(t);

    // Add bigrams for high-precision phrase matching
    if (i < rawTokens.length - 1) {
      tokens.push(`${t}_${rawTokens[i + 1]}`);
    }
  }

  return tokens;
}

/**
 * Builds vocabulary and vector index once at startup.
 */
export function buildIndexIfNeeded(): void {
  if (isIndexBuilt && recordVectors.size > 0) return;

  const records = loadAllDatasetRecords();
  const tokenDocFreq: Map<string, number> = new Map();
  const allTokensList: string[][] = [];

  for (const record of records) {
    const tokens = tokenize(record.searchableText);
    allTokensList.push(tokens);
    const unique = new Set(tokens);
    unique.forEach((t) => {
      tokenDocFreq.set(t, (tokenDocFreq.get(t) || 0) + 1);
    });
  }

  // Filter vocabulary (keep terms occurring in at least 1 document)
  vocabulary = Array.from(tokenDocFreq.keys());
  vocabIndexMap.clear();
  vocabulary.forEach((term, idx) => {
    vocabIndexMap.set(term, idx);
  });

  const N = records.length;

  // Vectorize all records using TF-IDF weights
  recordVectors.clear();
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const tokens = allTokensList[i];
    const vec = new Array(vocabulary.length).fill(0);

    const termCounts: Map<string, number> = new Map();
    tokens.forEach((t) => {
      termCounts.set(t, (termCounts.get(t) || 0) + 1);
    });

    termCounts.forEach((count, term) => {
      const idx = vocabIndexMap.get(term);
      if (idx !== undefined) {
        const df = tokenDocFreq.get(term) || 1;
        const idf = Math.log((N + 1) / (df + 0.5)) + 1;
        const tf = Math.sqrt(count);
        vec[idx] = tf * idf;
      }
    });

    recordVectors.set(record.id, vec);
  }

  isIndexBuilt = true;
  console.log(
    `[RAG Index] Successfully indexed ${records.length} records across ${vocabulary.length} distinct vocabulary terms.`
  );
}

/**
 * Computes cosine similarity between two float vectors.
 */
export function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Vectorizes an incoming user search query against the precomputed vocabulary.
 */
function vectorizeQuery(query: string): number[] {
  buildIndexIfNeeded();
  const tokens = tokenize(query);
  const vec = new Array(vocabulary.length).fill(0);

  tokens.forEach((t) => {
    const idx = vocabIndexMap.get(t);
    if (idx !== undefined) {
      vec[idx] += 1;
    }
  });

  return vec;
}

/**
 * High-precision Hybrid Semantic & Lexical Candidate Retrieval.
 * Returns top-K matching dataset records with grounded answer snippets.
 */
export async function retrieveCandidates(
  rawQuery: string,
  topK: number = 6
): Promise<ScoredChunk[]> {
  buildIndexIfNeeded();
  const records = loadAllDatasetRecords();
  if (records.length === 0) return [];

  const normalizedQuery = normalizeQueryForSearch(rawQuery);
  const queryVec = vectorizeQuery(normalizedQuery);
  const queryTokens = tokenize(normalizedQuery);
  const queryLower = normalizedQuery.toLowerCase();

  const scored: ScoredChunk[] = [];

  for (const record of records) {
    const recordVec = recordVectors.get(record.id);
    let vectorSim = recordVec ? cosineSimilarity(queryVec, recordVec) : 0;

    // Direct Term Overlap & Exact Phrase Boost
    let termMatchCount = 0;
    let exactPhraseMatch = 0;

    const recordSearchable = record.searchableText;
    const queryPhrases = normalizedQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);

    for (const phrase of queryPhrases) {
      if (recordSearchable.includes(phrase)) {
        termMatchCount++;
      }
    }

    // Direct query-to-query exact match bonus
    const queryEnLower = (record.queryEnglish || "").toLowerCase();
    const queryHiLower = (record.queryHindi || "").toLowerCase();

    if (queryEnLower && queryLower.includes(queryEnLower)) {
      exactPhraseMatch += 0.4;
    } else if (queryEnLower && queryEnLower.includes(queryLower)) {
      exactPhraseMatch += 0.35;
    }

    if (queryHiLower && queryLower.includes(queryHiLower)) {
      exactPhraseMatch += 0.4;
    }

    const termOverlapScore =
      queryPhrases.length > 0 ? termMatchCount / queryPhrases.length : 0;

    // Combined Hybrid Score (0.0 to 1.0)
    let combinedScore =
      vectorSim * 0.45 + termOverlapScore * 0.35 + exactPhraseMatch * 0.2;

    // Boost if query matches key topics
    if (combinedScore > 0.05 || termMatchCount > 0 || vectorSim > 0.1) {
      // Assemble best readable content snippet
      let contentSnippet = record.passages.join("\n\n");
      if (!contentSnippet && record.primaryAnswer) {
        contentSnippet = record.primaryAnswer;
      }

      scored.push({
        id: record.id,
        title: record.queryEnglish || record.primaryQuery || record.category,
        category: record.category,
        tags: record.tags,
        content: contentSnippet,
        answerSnippet: record.primaryAnswer || record.answerEnglish || record.answerHindi,
        score: Number(Math.min(0.99, Math.max(0.2, combinedScore + 0.3)).toFixed(3)),
      });
    }
  }

  // Sort descending by similarity score
  scored.sort((a, b) => b.score - a.score);

  // If no scores reached the threshold, return top matches by lexical overlap as safe fallback
  const results = scored.slice(0, topK).map((item, idx) => ({
    ...item,
    relevanceRank: idx + 1,
  }));

  if (results.length > 0) {
    console.log(
      `[RAG Retrieval] Query: "${rawQuery}" -> Retrieved ${results.length} records. Top Result: "${results[0].title}" (Score: ${results[0].score})`
    );
  } else {
    console.warn(`[RAG Retrieval] Query: "${rawQuery}" -> No matching dataset records found.`);
  }

  return results;
}

/**
 * Backward compatible helper to return all dataset chunks.
 */
export function loadChunks(): any[] {
  buildIndexIfNeeded();
  const records = loadAllDatasetRecords();
  return records.map((r) => ({
    id: r.id,
    title: r.queryEnglish || r.primaryQuery,
    category: r.category,
    tags: r.tags,
    content: r.passages.join(" ") || r.primaryAnswer,
    answer: r.primaryAnswer,
    query_hi: r.queryHindi,
    query_en: r.queryEnglish,
  }));
}
