import fs from "fs";
import path from "path";

export interface NormalizedDatasetRecord {
  id: string;
  queryHindi?: string;
  queryEnglish?: string;
  primaryQuery: string;
  answerHindi?: string;
  answerEnglish?: string;
  primaryAnswer: string;
  passages: string[];
  category: string;
  tags: string[];
  rawRecord: any;
  searchableText: string;
}

export interface DatasetLoadResult {
  records: NormalizedDatasetRecord[];
  totalRecords: number;
  sourcesLoaded: string[];
  schemaFieldsDetected: string[];
}

let cachedRecords: NormalizedDatasetRecord[] = [];
let isInitialized = false;

/**
 * Robust, schema-agnostic record normalizer.
 * Safely handles MSMARCO-XI, HH Goa chunks, and arbitrary indicative dataset schemas.
 */
export function normalizeRecord(raw: any, index: number): NormalizedDatasetRecord {
  const id = raw.query_id || raw.id || `doc-${index + 1}`;
  const detectedFields = Object.keys(raw);

  // 1. Extract Queries (English, Hindi, General)
  const queryHindi = raw.query || raw.query_hi || (raw.target_lang === "hi" ? raw.query : undefined);
  const queryEnglish = raw.Eng_Query || raw.query_en || (raw.source_lang === "en" ? raw.query : raw.title);
  const primaryQuery = queryEnglish || queryHindi || raw.title || raw.question || "";

  // 2. Extract Answers (handling Answer, answers, Eng_Answer, content)
  let answerHindi: string | undefined = undefined;
  if (typeof raw.Answer === "string") answerHindi = raw.Answer;
  else if (Array.isArray(raw.answers) && raw.answers.length > 0) answerHindi = raw.answers[0];

  let answerEnglish: string | undefined = undefined;
  if (typeof raw.Eng_Answer === "string") answerEnglish = raw.Eng_Answer;
  else if (typeof raw.answer_en === "string") answerEnglish = raw.answer_en;
  else if (typeof raw.content === "string") answerEnglish = raw.content;

  const primaryAnswer =
    answerEnglish ||
    answerHindi ||
    (Array.isArray(raw.answers) ? raw.answers.join(" ") : "") ||
    raw.content ||
    "";

  // 3. Extract Passages (handling passages object with passage_text array, array of strings, translated_passages)
  const passages: string[] = [];

  if (raw.passages) {
    if (Array.isArray(raw.passages)) {
      for (const p of raw.passages) {
        if (typeof p === "string") passages.push(p);
        else if (p && typeof p.passage_text === "string") passages.push(p.passage_text);
      }
    } else if (typeof raw.passages === "object" && Array.isArray(raw.passages.passage_text)) {
      for (const text of raw.passages.passage_text) {
        if (typeof text === "string" && text.trim()) passages.push(text.trim());
      }
    }
  }

  if (Array.isArray(raw.translated_passages)) {
    for (const tp of raw.translated_passages) {
      if (typeof tp === "string" && tp.trim()) passages.push(tp.trim());
    }
  }

  if (passages.length === 0 && raw.content) {
    passages.push(raw.content);
  }

  // 4. Extract Category and Tags
  const category = raw.category || raw.query_type || "MSMARCO Knowledge";
  const tags: string[] = Array.isArray(raw.tags) ? raw.tags : [];
  if (raw.source_lang) tags.push(raw.source_lang);
  if (raw.target_lang) tags.push(raw.target_lang);

  // 5. Construct Comprehensive Searchable Text (Query + Answers + Passages + Category + Tags)
  const searchableParts = [
    primaryQuery,
    queryEnglish || "",
    queryHindi || "",
    primaryAnswer,
    answerEnglish || "",
    answerHindi || "",
    passages.join(" "),
    category,
    tags.join(" "),
  ].filter(Boolean);

  const searchableText = searchableParts.join(" ").toLowerCase();

  return {
    id,
    queryHindi,
    queryEnglish,
    primaryQuery,
    answerHindi,
    answerEnglish,
    primaryAnswer,
    passages,
    category,
    tags,
    rawRecord: raw,
    searchableText,
  };
}

/**
 * Loads and indexes all knowledge bases (MSMARCO-XI Indic dataset + HH Goa chunks).
 */
export function loadAllDatasetRecords(): NormalizedDatasetRecord[] {
  if (isInitialized && cachedRecords.length > 0) {
    return cachedRecords;
  }

  const loaded: NormalizedDatasetRecord[] = [];
  const sourcesLoaded: string[] = [];
  const detectedFields = new Set<string>();

  const dataDir = path.join(process.cwd(), "server", "dataset");

  // 1. Load MSMARCO-XI dataset
  const msmarcoPath = path.join(dataDir, "msmarco_xi.json");
  if (fs.existsSync(msmarcoPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(msmarcoPath, "utf-8"));
      if (Array.isArray(raw)) {
        raw.forEach((r, idx) => {
          Object.keys(r).forEach((k) => detectedFields.add(k));
          loaded.push(normalizeRecord(r, loaded.length));
        });
        sourcesLoaded.push(`MSMARCO-XI (${raw.length} records)`);
      }
    } catch (e) {
      console.error("[DatasetLoader] Failed to parse msmarco_xi.json:", e);
    }
  }

  // 2. Load HH Goa Chunks
  const chunksPath = path.join(dataDir, "chunks.json");
  if (fs.existsSync(chunksPath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(chunksPath, "utf-8"));
      if (Array.isArray(raw)) {
        raw.forEach((r, idx) => {
          Object.keys(r).forEach((k) => detectedFields.add(k));
          loaded.push(normalizeRecord(r, loaded.length));
        });
        sourcesLoaded.push(`HH Goa Specs (${raw.length} chunks)`);
      }
    } catch (e) {
      console.error("[DatasetLoader] Failed to parse chunks.json:", e);
    }
  }

  if (loaded.length === 0) {
    console.error("[DatasetLoader] CRITICAL: No dataset records could be loaded!");
  } else {
    console.log(
      `[DatasetLoader] Successfully loaded & normalized ${loaded.length} records from: ${sourcesLoaded.join(", ")}`
    );
    console.log(
      `[DatasetLoader] Detected dynamic schema fields: [${Array.from(detectedFields).join(", ")}]`
    );
  }

  cachedRecords = loaded;
  isInitialized = true;
  return cachedRecords;
}

/**
 * Normalizes user questions for retrieval by stripping speech disfluencies and conversational prefixes.
 */
export function normalizeQueryForSearch(query: string): string {
  if (!query) return "";

  let cleaned = query.trim();

  // Speech artifacts and conversational prefixes to remove
  const speechFillers = [
    /^(?:hey|hi|hello|okay|ok|yo|namaste|sunie|arrey)\s+(?:vaani|vani|assistant)?[\s,.]*/i,
    /^(?:can\s+you\s+(?:please\s+)?(?:tell\s+me|explain|answer)|could\s+you\s+please|please\s+tell\s+me|batao|bataiye|samjhao)[\s,.]*/i,
    /^(?:i\s+want\s+to\s+know|do\s+you\s+know|what\s+do\s+you\s+know\s+about)[\s,.]*/i,
    /\b(?:um|uh|er|ah|like|you know)\b/gi,
  ];

  for (const pattern of speechFillers) {
    cleaned = cleaned.replace(pattern, " ").trim();
  }

  // Remove trailing punctuation marks that can impede token matching
  cleaned = cleaned.replace(/[?!.,;:]+$/, "").trim();

  return cleaned || query.trim();
}
