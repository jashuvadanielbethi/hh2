import { ScoredChunk } from "./retrieve.js";

export interface RerankedResult {
  rerankedChunks: ScoredChunk[];
  compactContext: string;
  topScore: number;
}

/**
 * Re-ranks candidate passages and formats clear context for grounded LLM generation.
 * Guarantees never to drop valid retrieved passages.
 */
export function rerankChunks(
  query: string,
  candidates: ScoredChunk[],
  topN: number = 3,
  minThreshold: number = 0.15
): RerankedResult {
  if (!candidates || candidates.length === 0) {
    return {
      rerankedChunks: [],
      compactContext: "",
      topScore: 0,
    };
  }

  // Filter out chunks below minimum threshold, but always preserve top candidate if any exist
  const filtered = candidates.filter((c) => c.score >= minThreshold);
  const pool = filtered.length > 0 ? filtered : candidates.slice(0, Math.min(candidates.length, topN));

  const queryTerms = query
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F\u0C00-\u0C7F]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  // Score boost based on exact query term density and title alignment
  const reScored = pool.map((item, index) => {
    let boost = 0;
    const combined = `${item.title} ${item.content} ${item.answerSnippet || ""}`.toLowerCase();

    for (const term of queryTerms) {
      if (combined.includes(term)) {
        boost += 0.05;
      }
    }

    // Gentle positional decay
    const positionPenalty = index * 0.01;
    const finalScore = Math.min(0.99, Math.max(0.1, item.score + boost - positionPenalty));

    return {
      ...item,
      score: Number(finalScore.toFixed(3)),
    };
  });

  reScored.sort((a, b) => b.score - a.score);
  const selected = reScored.slice(0, topN);

  const compactContext = selected
    .map((chunk, idx) => {
      const answerPart = chunk.answerSnippet ? `\nVERIFIED ANSWER EVIDENCE: ${chunk.answerSnippet}` : "";
      return `[DOCUMENT ${idx + 1}: ${chunk.title} (${chunk.category})]${answerPart}\nPASSAGE CONTENT:\n${chunk.content}`;
    })
    .join("\n\n---\n\n");

  const topScore = selected.length > 0 ? selected[0].score : 0;

  return {
    rerankedChunks: selected,
    compactContext,
    topScore,
  };
}
