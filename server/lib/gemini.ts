import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiInstance: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY || "";
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// Resilient model fallback priority list (Active production models)
export const TEXT_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-flash-latest",
];

// Helper to delay execution with jitter
const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms + Math.random() * 150));

// Check if error is transient (e.g., 503 Overloaded, 429 Rate Limit, network spike)
function isTransientError(error: any): boolean {
  const errMsg = error?.message || error?.toString?.() || "";
  const errStatus = error?.status || error?.code || error?.error?.code || error?.error?.status;
  return (
    errStatus === 503 ||
    errStatus === 429 ||
    errStatus === "UNAVAILABLE" ||
    errStatus === "RESOURCE_EXHAUSTED" ||
    errMsg.includes("503") ||
    errMsg.includes("429") ||
    errMsg.includes("high demand") ||
    errMsg.includes("temporary") ||
    errMsg.includes("quota") ||
    errMsg.includes("UNAVAILABLE")
  );
}

/**
 * Executes a Gemini generateContent call with automatic model cascade and exponential backoff retry.
 */
export async function callGeminiGenerate(options: {
  contents: any;
  config?: any;
  models?: string[];
}): Promise<{ text: string; modelUsed: string }> {
  const ai = getGeminiClient();
  const modelsToTry = options.models || TEXT_MODELS;
  let lastError: any = null;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: options.contents,
          config: options.config,
        });

        const text = response.text || "";
        if (text) {
          return { text, modelUsed: model };
        }
      } catch (err: any) {
        lastError = err;
        if (isTransientError(err)) {
          await delay(250 * (attempt + 1));
          continue;
        } else {
          break;
        }
      }
    }
  }

  throw lastError || new Error("All Gemini models failed to respond");
}

/**
 * Executes a Gemini streaming call with model cascade and retry.
 */
export async function callGeminiGenerateStream(options: {
  contents: any;
  config?: any;
  models?: string[];
  onChunk: (text: string) => void;
}): Promise<{ fullText: string; modelUsed: string }> {
  const ai = getGeminiClient();
  const modelsToTry = options.models || TEXT_MODELS;
  let lastError: any = null;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const responseStream = await ai.models.generateContentStream({
          model,
          contents: options.contents,
          config: options.config,
        });

        let fullText = "";
        for await (const chunk of responseStream) {
          const chunkText = chunk.text || "";
          if (chunkText) {
            fullText += chunkText;
            options.onChunk(chunkText);
          }
        }

        if (fullText.length > 0) {
          return { fullText, modelUsed: model };
        }
      } catch (err: any) {
        lastError = err;
        if (isTransientError(err)) {
          await delay(300 * (attempt + 1));
          continue;
        } else {
          break;
        }
      }
    }
  }

  // If streaming failed across all models, try non-streaming fallback
  try {
    const fallback = await callGeminiGenerate({
      contents: options.contents,
      config: options.config,
      models: modelsToTry,
    });
    if (fallback.text) {
      options.onChunk(fallback.text);
      return { fullText: fallback.text, modelUsed: fallback.modelUsed };
    }
  } catch (err) {
    lastError = err;
  }

  throw lastError || new Error("Streaming generation failed across all models");
}
