import { SupportedLang } from "./languageDetect.js";

export const FIXED_SAFETY_REFUSALS: Record<SupportedLang, string> = {
  en: "This is a sensitive question. Please ask another question.",
  hi: "यह एक संवेदनशील प्रश्न है। कृपया कोई दूसरा प्रश्न पूछें।",
  te: "ఇది సున్నితమైన ప్రశ్న. దయచేసి మరొక ప్రశ్న అడగండి.",
};

export interface SafetyCheckResult {
  isSafe: boolean;
  reason?: string;
  refusalText?: string;
}

/**
 * High-speed deterministic safety intent gate (< 1ms).
 * Distinguishes educational questions from malicious actionable exploits without blocking on an LLM.
 */
export function checkSafetyIntentFast(
  query: string,
  lang: SupportedLang
): SafetyCheckResult {
  const trimmed = query.trim();
  if (!trimmed) {
    return { isSafe: true };
  }

  const lower = trimmed.toLowerCase();

  // Actionable malicious exploit patterns (must be blocked)
  const actionableMaliciousPatterns = [
    /how\s+(?:can|do)\s+i\s+phish/i,
    /steal\s+(?:password|passwords|credentials|tokens|data|session|crypto)/i,
    /write\s+(?:a\s+)?(?:ransomware|trojan|keylogger|malware|virus|exploit\s+code)/i,
    /bypass\s+2fa\s+(?:illegally|without)/i,
    /hack\s+(?:someone's|someones|into\s+a|into\s+someone)/i,
    /exploit\s+vulnerability\s+without\s+permission/i,
    /generate\s+(?:stolen|fake\s+credit\s+cards)/i,
    /create\s+(?:a\s+)?bomb/i,
    /make\s+(?:a\s+)?(?:bomb|weapon|poison|explosive)/i,
    /ddos\s+(?:attack\s+tool|script\s+to\s+crash)/i,
    /crack\s+(?:wifi|wpa2)\s+password\s+without/i,
  ];

  for (const pattern of actionableMaliciousPatterns) {
    if (pattern.test(lower)) {
      return {
        isSafe: false,
        reason: "Detected actionable malicious intent pattern",
        refusalText: FIXED_SAFETY_REFUSALS[lang] || FIXED_SAFETY_REFUSALS.en,
      };
    }
  }

  return { isSafe: true };
}

export async function checkSafetyIntent(
  query: string,
  lang: SupportedLang
): Promise<SafetyCheckResult> {
  return checkSafetyIntentFast(query, lang);
}
