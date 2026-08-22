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

  // Check browser capability on mount
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !navigator?.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === "undefined"
    ) {
      setIsSupported(false);
    }
  }, []);

  // Helper to safely stop all microphone tracks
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

  // Start Voice Recording
  const startRecording = useCallback(async () => {
    setErrorMessage(null);

    if (
      typeof window === "undefined" ||
      !navigator?.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder === "undefined"
    ) {
      setStatus("error");
      setErrorMessage(
        "Your browser does not support microphone recording. Please use Chrome, Edge, Safari, or type your query."
      );
      return;
    }

    // Abort any ongoing STT or fetch
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setStatus("requesting_permission");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      // Initialize AudioContext for live audio visualizer
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as any).webkitAudioContext;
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

        const chunks = audioChunksRef.current;
        const actualMime = recorder.mimeType || mimeType || "audio/webm";
        const audioBlob = new Blob(chunks, { type: actualMime });

        if (audioBlob.size < 500) {
          setStatus("idle");
          setErrorMessage("I couldn't hear anything. Please try speaking again.");
          return;
        }

        // Send to STT Pipeline
        setStatus("transcribing");
        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          const response = await fetch("/api/stt", {
            method: "POST",
            headers: {
              "Content-Type": actualMime,
              "x-language": preferredLanguage,
            },
            body: audioBlob,
            signal: controller.signal,
          });

          if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(
              errData.error || `Speech recognition failed with status ${response.status}`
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

          // Automatically feed recognized transcript to RAG / LLM query runner immediately!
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
