import { normalizeQueryForSearch } from "./datasetLoader.js";
import { retrieveCandidates } from "./retrieve.js";

export type QueryRoute = "DATASET_RAG" | "DIRECT_LLM";

export interface RoutingResult {
  route: QueryRoute;
  confidence: number;
  reason: string;
}

/**
 * Intelligent Query Router.
 * Ensures dataset questions (including MSMARCO-XI, Indic questions, and HH Goa specs)
 * are always routed to DATASET_RAG.
 */
export async function routeQuery(query: string): Promise<RoutingResult> {
  const clean = normalizeQueryForSearch(query);
  const lower = clean.toLowerCase();

  // Pure conversational greetings with zero informational question
  const pureGreetings = [
    /^hello\s*$/i,
    /^hi\s*$/i,
    /^hey\s*$/i,
    /^namaste\s*$/i,
    /^namaskaram\s*$/i,
    /^good\s+(morning|afternoon|evening)\s*$/i,
  ];

  for (const regex of pureGreetings) {
    if (regex.test(lower)) {
      return {
        route: "DIRECT_LLM",
        confidence: 0.99,
        reason: "Conversational greeting",
      };
    }
  }

  // Quick pre-retrieval check: if candidates exist with reasonable score, definitely use RAG
  try {
    const candidates = await retrieveCandidates(clean, 3);
    if (candidates.length > 0 && candidates[0].score >= 0.25) {
      return {
        route: "DATASET_RAG",
        confidence: candidates[0].score,
        reason: `Matched dataset entity/passage: "${candidates[0].title}"`,
      };
    }
  } catch {
    // Fall back to RAG by default for knowledge preservation
  }

  // Default to DATASET_RAG for any informational question to ensure evidence lookup
  return {
    route: "DATASET_RAG",
    confidence: 0.9,
    reason: "Informational inquiry routed to knowledge base search",
  };
}

export function routeQueryFast(query: string): RoutingResult {
  const clean = normalizeQueryForSearch(query);
  const lower = clean.toLowerCase();

  const pureGreetings = [
    /^hello\s*$/i,
    /^hi\s*$/i,
    /^hey\s*$/i,
    /^namaste\s*$/i,
    /^namaskaram\s*$/i,
  ];

  for (const regex of pureGreetings) {
    if (regex.test(lower)) {
      return {
        route: "DIRECT_LLM",
        confidence: 0.99,
        reason: "Conversational greeting",
      };
    }
  }

  return {
    route: "DATASET_RAG",
    confidence: 0.95,
    reason: "Dataset RAG lookup",
  };
}
