import { getGeminiClient, callGeminiGenerate } from "./gemini.js";

export interface STTResult {
  transcript: string;
  language: string;
  engine: "sarvam" | "gemini_audio";
  durationMs: number;
}

export async function transcribeAudioBuffer(
  audioBuffer: Buffer,
  contentType: string = "audio/webm",
  preferredLanguage: string = "en"
): Promise<STTResult> {
  const startTime = Date.now();
  const sarvamApiKey = process.env.SARVAM_API_KEY;

  const sarvamLangMap: Record<string, string> = {
    en: "en-IN",
    hi: "hi-IN",
    te: "te-IN",
  };
  const sarvamLangCode = sarvamLangMap[preferredLanguage] || "en-IN";

  let cleanMime = contentType.split(";")[0].trim().toLowerCase();
  if (!cleanMime || cleanMime === "application/octet-stream") {
    cleanMime = "audio/webm";
  }

  let ext = "webm";
  if (cleanMime.includes("wav")) ext = "wav";
  else if (cleanMime.includes("mp4") || cleanMime.includes("m4a")) ext = "m4a";
  else if (cleanMime.includes("ogg")) ext = "ogg";
  else if (cleanMime.includes("mp3")) ext = "mp3";

  // 1. Try Primary STT: Sarvam AI STT (saarika:v2.5) with quick timeout
  if (sarvamApiKey) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const formData = new FormData();
      const audioBlob = new Blob([audioBuffer], { type: cleanMime });
      formData.append("file", audioBlob, `recording.${ext}`);
      formData.append("language_code", sarvamLangCode);
      formData.append("model", "saarika:v2.5");

      const response = await fetch("https://api.sarvam.ai/speech-to-text", {
        method: "POST",
        headers: {
          "api-subscription-key": sarvamApiKey,
        },
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data: any = await response.json();
        const transcript = (data?.transcript || "").trim();
        const detectedLang = data?.language_code || sarvamLangCode;
        const durationMs = Date.now() - startTime;

        if (transcript) {
          console.log(`[STT] Sarvam STT Success (${durationMs}ms): "${transcript}"`);
          return {
            transcript,
            language: detectedLang,
            engine: "sarvam",
            durationMs,
          };
        }
      }
    } catch (err: any) {
      console.warn(`[STT] Sarvam STT error or timeout: ${err?.message || err}`);
    }
  }

  // 2. Direct Fallback: Gemini Flash Audio STT (Ultra-fast multimodal audio transcription)
  try {
    const base64Audio = audioBuffer.toString("base64");

    const promptText = `Transcribe the spoken audio in Indian English, Hindi, or Telugu. Output ONLY the raw transcription without quotation marks or conversational commentary. If the audio is empty or unintelligible noise, output nothing.`;

    const result = await callGeminiGenerate({
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: cleanMime as any,
                data: base64Audio,
              },
            },
            {
              text: promptText,
            },
          ],
        },
      ],
      config: {
        temperature: 0.0,
      },
      models: ["gemini-3.6-flash", "gemini-3.7-flash", "gemini-flash-latest"],
    });

    const transcript = (result.text || "").trim().replace(/^["']|["']$/g, "");
    const durationMs = Date.now() - startTime;

    console.log(`[STT] Gemini Audio STT (${result.modelUsed}) Success (${durationMs}ms): "${transcript}"`);
    return {
      transcript,
      language: preferredLanguage || "en",
      engine: "gemini_audio",
      durationMs,
    };
  } catch (geminiAudioErr: any) {
    console.error("[STT] Audio transcription error:", geminiAudioErr);
    return {
      transcript: "",
      language: preferredLanguage || "en",
      engine: "gemini_audio",
      durationMs: Date.now() - startTime,
    };
  }
}
