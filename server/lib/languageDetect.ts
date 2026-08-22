export type SupportedLang = "en" | "hi" | "te";

export interface LanguageDetectionResult {
  code: SupportedLang;
  name: string;
  confidence: number;
}

/**
 * Ultra-fast, zero-latency script & keyword language detector (< 1ms).
 * Bypasses blocking LLM round-trips for maximum responsiveness.
 */
export function fastScriptLanguageDetect(text: string): SupportedLang {
  if (!text || text.trim().length === 0) return "en";

  const devanagariRegex = /[\u0900-\u097F]/;
  const teluguRegex = /[\u0C00-\u0C7F]/;

  let devanagariCount = 0;
  let teluguCount = 0;

  for (const char of text) {
    if (devanagariRegex.test(char)) devanagariCount++;
    if (teluguRegex.test(char)) teluguCount++;
  }

  if (teluguCount > 0 && teluguCount >= devanagariCount) {
    return "te";
  }
  if (devanagariCount > 0) {
    return "hi";
  }

  // Transliterated keyword heuristics (Hinglish / Telugish)
  const lower = text.toLowerCase();
  const hindiKeywords = [
    " kya ", " kaise ", " kab ", " kahan ", " kyun ", " batao ", " bataiye ",
    " shuru ", " tareekh ", " namaste ", " samjhao ", " kaun ", " kisko ", " mein kya "
  ];
  const teluguKeywords = [
    " enti ", " ela ", " eppudu ", " ekkada ", " enduku ", " cheppandi ", " telupandi ",
    " undhi ", " namaskaram ", " vivarinchandi "
  ];

  const padded = ` ${lower} `;
  let hiMatch = 0;
  let teMatch = 0;

  for (const kw of hindiKeywords) {
    if (padded.includes(kw)) hiMatch++;
  }
  for (const kw of teluguKeywords) {
    if (padded.includes(kw)) teMatch++;
  }

  if (teMatch > hiMatch && teMatch > 0) return "te";
  if (hiMatch > 0) return "hi";

  return "en";
}

export function detectLanguageFast(text: string): LanguageDetectionResult {
  const code = fastScriptLanguageDetect(text);
  const name =
    code === "hi"
      ? "Hindi (हिंदी)"
      : code === "te"
      ? "Telugu (తెలుగు)"
      : "English";
  return {
    code,
    name,
    confidence: 0.98,
  };
}

export async function detectLanguage(text: string): Promise<LanguageDetectionResult> {
  return detectLanguageFast(text);
}
