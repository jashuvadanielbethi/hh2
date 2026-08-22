import { useState, useEffect, useRef, useCallback } from "react";
import { SupportedLanguage } from "../types.js";

export function useSpeechSynthesis() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [currentVoiceName, setCurrentVoiceName] = useState<string>("");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsSupported(false);
    }
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  const getBestIndianVoice = useCallback((lang: SupportedLanguage = "en"): SpeechSynthesisVoice | null => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;

    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;

    if (lang === "hi") {
      // 1. Exact Hindi India match
      const hiIn = voices.find((v) => v.lang === "hi-IN" || v.lang === "hi_IN");
      if (hiIn) return hiIn;
      // 2. Any Hindi voice
      const anyHi = voices.find((v) => v.lang.startsWith("hi") || v.name.toLowerCase().includes("hindi"));
      if (anyHi) return anyHi;
    } else if (lang === "te") {
      const teIn = voices.find((v) => v.lang === "te-IN" || v.lang === "te_IN");
      if (teIn) return teIn;
      const anyTe = voices.find((v) => v.lang.startsWith("te") || v.name.toLowerCase().includes("telugu"));
      if (anyTe) return anyTe;
    } else {
      // English -> Prioritize Indian English (en-IN)
      const enIn = voices.find((v) => v.lang === "en-IN" || v.lang === "en_IN" || v.name.toLowerCase().includes("india"));
      if (enIn) return enIn;
    }

    // Default fallback to first voice matching language prefix
    return voices.find((v) => v.lang.startsWith(lang)) || null;
  }, []);

  const speak = useCallback(
    (text: string, lang: SupportedLanguage = "en", onFirstAudio?: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }

      window.speechSynthesis.cancel();

      const cleanText = text.trim();
      if (!cleanText) return;

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utteranceRef.current = utterance;

      const voice = getBestIndianVoice(lang);
      if (voice) {
        utterance.voice = voice;
        setCurrentVoiceName(voice.name);
      }

      if (lang === "hi") {
        utterance.lang = "hi-IN";
      } else if (lang === "te") {
        utterance.lang = "te-IN";
      } else {
        utterance.lang = "en-IN";
      }

      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setIsPlaying(true);
        if (onFirstAudio) onFirstAudio();
      };
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);

      window.speechSynthesis.speak(utterance);
    },
    [getBestIndianVoice]
  );

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isPlaying,
    isSupported,
    currentVoiceName,
    speak,
    stop,
  };
}
