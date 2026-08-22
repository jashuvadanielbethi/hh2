import { callGeminiGenerateStream } from "./gemini.js";
import { SupportedLang } from "./languageDetect.js";

export const LOW_CONFIDENCE_FALLBACKS: Record<SupportedLang, string> = {
  en: "I couldn't find enough relevant information in the knowledge base to answer that accurately. You can try rephrasing the question.",
  hi: "मुझे इस प्रश्न का सटीक उत्तर देने के लिए ज्ञानकोश में पर्याप्त प्रासंगिक जानकारी नहीं मिली। कृपया अपने प्रश्न को फिर से लिखने का प्रयास करें।",
  te: "ఖచ్చితమైన సమాధానం ఇవ్వడానికి నాలెడ్జ్ బేస్‌లో తగినంత సంబంధిత సమాచారం కనుగొనబడలేదు. దయచేసి ప్రశ్నను మళ్లీ అడగడానికి ప్రయత్నించండి.",
};

export interface GenerateParams {
  query: string;
  lang: SupportedLang;
  mode: "RAG" | "DIRECT_LLM";
  context?: string;
  onToken?: (token: string) => void;
}

export interface GenerateResult {
  answer: string;
  isLowConfidence: boolean;
  generationTimeMs: number;
  timeToFirstTokenMs: number;
  modelUsed: string;
}

export async function generateAnswer(params: GenerateParams): Promise<GenerateResult> {
  const { query, lang, mode, context, onToken } = params;
  const startTime = Date.now();
  let timeToFirstTokenMs = 0;
  let firstTokenEmitted = false;

  const langNames: Record<SupportedLang, string> = {
    en: "English",
    hi: "Hindi (हिंदी)",
    te: "Telugu (తెలుగు)",
  };

  const targetLang = langNames[lang] || "English";

  let promptContent = "";
  const systemInstruction = `You are VAANI, an intelligent, voice-enabled assistant for Hacker House Goa 2026 and indicative open knowledge.
You answer questions directly, accurately, and naturally in ${targetLang}.`;

  if (mode === "RAG" && context && context.trim().length > 0) {
    promptContent = `You are VAANI.

Answer the user's question using the retrieved knowledge-base context.
The retrieved context is the primary source of truth.
Answer the exact question asked.
Use the relevant information from the retrieved records.
Do not ignore relevant retrieved information.
Do not invent facts.
Do not add unrelated information.
Do not repeat the entire dataset passage.
Synthesize the evidence into a clear, concise answer that directly addresses the user's question.
If the retrieved context contains enough information to answer the question, YOU MUST ANSWER THE QUESTION.
Only say that the information could not be found if the retrieved context genuinely contains no information relevant to the question.

RETRIEVED KNOWLEDGE BASE EVIDENCE:
${context}

USER QUESTION:
${query}

DIRECT GROUNDED ANSWER (in ${targetLang}):`;
  } else {
    promptContent = `You are VAANI. Answer the user's question directly, accurately, and concisely in 2 to 4 sentences in ${targetLang}.

USER QUESTION:
${query}

ANSWER (in ${targetLang}):`;
  }

  try {
    const { fullText, modelUsed } = await callGeminiGenerateStream({
      contents: promptContent,
      config: {
        systemInstruction,
        temperature: 0.2,
      },
      models: ["gemini-3.6-flash", "gemini-3.7-flash", "gemini-flash-latest"],
      onChunk: (token: string) => {
        if (!firstTokenEmitted && token.trim().length > 0) {
          firstTokenEmitted = true;
          timeToFirstTokenMs = Date.now() - startTime;
        }
        if (onToken) {
          onToken(token);
        }
      },
    });

    const generationTimeMs = Date.now() - startTime;
    const isLowConfidence =
      fullText.includes(LOW_CONFIDENCE_FALLBACKS[lang]) ||
      fullText.includes("पर्याप्त प्रासंगिक जानकारी नहीं मिली") ||
      fullText.includes("తగినంత సంబంధిత సమాచారం");

    return {
      answer: fullText.trim(),
      isLowConfidence,
      generationTimeMs,
      timeToFirstTokenMs: timeToFirstTokenMs || generationTimeMs,
      modelUsed,
    };
  } catch (error) {
    console.error("[generateAnswer] Error calling Gemini:", error);
    const fallbackAnswer =
      mode === "RAG"
        ? LOW_CONFIDENCE_FALLBACKS[lang]
        : "I encountered a temporary connection issue. Please try asking again.";

    if (onToken) {
      onToken(fallbackAnswer);
    }

    const elapsed = Date.now() - startTime;
    return {
      answer: fallbackAnswer,
      isLowConfidence: true,
      generationTimeMs: elapsed,
      timeToFirstTokenMs: elapsed,
      modelUsed: "fallback",
    };
  }
}
