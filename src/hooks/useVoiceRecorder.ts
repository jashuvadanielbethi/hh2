import { useState, useRef, useCallback, useEffect } from "react";
import { SupportedLanguage } from "../types.js";

export type RecorderStatus =
  | "idle"
  | "requesting_permission"
  | "recording"
  | "transcribing"
  | "error";

export interface UseVoiceRecorderProps {
  onTranscript: (
    transcript: string,
    detectedLang?: SupportedLanguage,
    sttDurationMs?: number
  ) => void;
  preferredLanguage?: SupportedLanguage;
}

export function useVoiceRecorder({
  onTranscript,
  preferredLanguage = "en",
}: UseVoiceRecorderProps) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [lastTranscript, setLastTranscript] = useState<string>("");

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const speechTranscriptRef = useRef<string>("");
  const recordingStartTimeRef = useRef<number>(0);

  // Check browser capability on mount
  useEffect(() => {
    const hasMedia = typeof navigator !== "undefined" && !!navigator?.mediaDevices?.getUserMedia;
    const hasSpeechRec = typeof window !== "undefined" && (!!(window as any).webkitSpeechRecognition || !!(window as any).SpeechRecognition);
    const hasRecorder = typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined";

    if (!hasMedia && !hasSpeechRec && !hasRecorder) {
      setIsSupported(false);
    }
  }, []);

  // Helper to safely stop all microphone tracks and audio context
  const stopTracksAndAudioContext = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      try {
        audioContextRef.current.close();
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  // Determine best supported recording MIME type
  const getSupportedMimeType = (): string => {
    if (typeof MediaRecorder === "undefined") return "audio/webm";
    const types = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4",
      "audio/ogg;codecs=opus",
      "audio/wav",
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return "";
  };

  // Get SpeechRecognition language code
  const getSpeechRecLang = (lang: SupportedLanguage): string => {
    switch (lang) {
      case "hi":
        return "hi-IN";
      case "te":
        return "te-IN";
      case "en":
      default:
        return "en-IN";
    }
  };

  // Start Voice Recording
  const startRecording = useCallback(async () => {
    setErrorMessage(null);
    speechTranscriptRef.current = "";
    recordingStartTimeRef.current = Date.now();

    if (
      typeof window === "undefined" ||
      (!navigator?.mediaDevices?.getUserMedia &&
        !(window as any).webkitSpeechRecognition &&
        !(window as any).SpeechRecognition)
    ) {
      setStatus("error");
      setErrorMessage(
        "Your browser does not support voice recording. Please use Chrome, Edge, Safari, or type your query."
      );
      return;
    }

    // Abort any ongoing fetch
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setStatus("requesting_permission");

    // Try starting Web Speech API in parallel for high-speed client transcription
    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognitionClass) {
      try {
        const recognition = new SpeechRecognitionClass();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = getSpeechRecLang(preferredLanguage);

        recognition.onresult = (event: any) => {
          let interim = "";
          let final = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              final += transcript + " ";
            } else {
              interim += transcript;
            }
          }
          const combined = (final + interim).trim();
          if (combined) {
            speechTranscriptRef.current = combined;
            setLastTranscript(combined);
          }
        };

        recognition.onerror = (recErr: any) => {
          console.warn("[WebSpeechAPI] recognition notice:", recErr?.error || recErr);
        };

        recognition.start();
        speechRecognitionRef.current = recognition;
      } catch (e) {
        console.warn("[WebSpeechAPI] start failed, falling back to MediaRecorder:", e);
      }
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      // Initialize AudioContext for visualizer
      try {
        const AudioCtx =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          analyserRef.current = analyser;

          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);

          const updateVolume = () => {
            if (analyserRef.current) {
              analyserRef.current.getByteFrequencyData(dataArray);
              let sum = 0;
              for (let i = 0; i < bufferLength; i++) {
                sum += dataArray[i];
              }
              const average = sum / bufferLength;
              const normalized = Math.min(100, Math.round((average / 128) * 100));
              setAudioLevel(normalized);
              animFrameRef.current = requestAnimationFrame(updateVolume);
            }
          };
          animFrameRef.current = requestAnimationFrame(updateVolume);
        }
      } catch (audioCtxErr) {
        console.warn("AudioContext visualizer initialization skipped:", audioCtxErr);
      }

      const mimeType = getSupportedMimeType();
      const options: MediaRecorderOptions = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopTracksAndAudioContext();

        // 1. If Web Speech API already captured the transcript cleanly, deliver it instantly!
        const webSpeechResult = speechTranscriptRef.current.trim();
        if (webSpeechResult && webSpeechResult.length > 1) {
          const duration = Date.now() - recordingStartTimeRef.current;
          setStatus("idle");
          setLastTranscript(webSpeechResult);
          onTranscript(webSpeechResult, preferredLanguage, duration);
          return;
        }

        const chunks = audioChunksRef.current;
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const audioBlob = new Blob(chunks, { type: actualMime });

        if (audioBlob.size < 500) {
          setStatus("idle");
          setErrorMessage("I couldn't hear anything. Please try speaking again.");
          return;
        }

        // 2. Send to Server STT Pipeline (/api/stt with fallback to /stt)
        setStatus("transcribing");
        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          // Attempt "https://hh2-zjgz.onrender.com/api/stt first
          let response = await fetch("https://hh2-zjgz.onrender.com/api/stt", {
            method: "POST",
            headers: {
              "Content-Type": actualMime,
              "x-language": preferredLanguage,
            },
            body: audioBlob,
            signal: controller.signal,
          }).catch(() => null);

          // If 404 or failed, retry with direct /stt
          if (!response || !response.ok) {
            if (!response || response.status === 404) {
              "https://hh2-zjgz.onrender.com/api/stt"
                method: "POST",
                headers: {
                  "Content-Type": actualMime,
                  "x-language": preferredLanguage,
                },
                body: audioBlob,
                signal: controller.signal,
              }).catch(() => null);
            }
          }

          if (!response || !response.ok) {
            const errData = response ? await response.json().catch(() => ({})) : {};
            throw new Error(
              errData.error || (response ? `Speech recognition failed with status ${response.status}` : "Unable to reach server speech recognition service")
            );
          }

          const data = await response.json();
          const transcript = (data.transcript || "").trim();

          if (!transcript) {
            setStatus("idle");
            setErrorMessage(
              data.message || "I couldn't hear anything clearly. Please try speaking again."
            );
            return;
          }

          setLastTranscript(transcript);
          setStatus("idle");

          // Automatically feed recognized transcript to RAG pipeline
          onTranscript(transcript, data.language, data.durationMs);
        } catch (sttErr: any) {
          if (sttErr.name === "AbortError") {
            setStatus("idle");
            return;
          }
          console.error("STT Error:", sttErr);
          setStatus("error");
          setErrorMessage(
            sttErr.message || "Failed to transcribe speech. Please try again or type below."
          );
        }
      };

      recorder.start(100);
      setStatus("recording");
    } catch (err: any) {
      stopTracksAndAudioContext();
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // ignore
        }
        speechRecognitionRef.current = null;
      }
      setStatus("error");

      const errName = err?.name || "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setErrorMessage(
          "Microphone permission was denied. Please allow microphone access in your browser settings and try again."
        );
      } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
        setErrorMessage("No microphone detected. Please connect a microphone and try again.");
      } else if (errName === "NotReadableError" || errName === "TrackStartError") {
        setErrorMessage("Microphone is currently in use by another application.");
      } else {
        setErrorMessage(
          err?.message || "Failed to access microphone. Please check your browser permissions."
        );
      }
    }
  }, [preferredLanguage, stopTracksAndAudioContext, onTranscript]);

  // Stop Voice Recording
  const stopRecording = useCallback(() => {
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        // ignore
      }
      speechRecognitionRef.current = null;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.stop();
      } catch (err) {
        console.error("Error stopping MediaRecorder:", err);
        stopTracksAndAudioContext();
        setStatus("idle");
      }
    } else {
      stopTracksAndAudioContext();
      setStatus("idle");
    }
  }, [stopTracksAndAudioContext]);

  // Toggle Recording
  const toggleRecording = useCallback(() => {
    if (status === "recording") {
      stopRecording();
    } else if (status === "idle" || status === "error") {
      startRecording();
    }
  }, [status, startRecording, stopRecording]);

  // Clear Error
  const clearError = useCallback(() => {
    setErrorMessage(null);
    if (status === "error") {
      setStatus("idle");
    }
  }, [status]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopTracksAndAudioContext();
      if (speechRecognitionRef.current) {
        try {
          speechRecognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [stopTracksAndAudioContext]);

  return {
    status,
    isListening: status === "recording",
    isTranscribing: status === "transcribing",
    isRequestingPermission: status === "requesting_permission",
    audioLevel,
    errorMessage,
    isSupported,
    lastTranscript,
    startRecording,
    stopRecording,
    toggleRecording,
    clearError,
  };
}
