import { useState, useCallback, useRef } from "react";
import {
  PipelineStep,
  PipelineStatusEvent,
  SourceChunk,
  QueryMetrics,
  SupportedLanguage,
  StreamDonePayload,
} from "../types.js";

export interface PipelineState {
  step: PipelineStep;
  statusHistory: PipelineStatusEvent[];
  activeStatusTitle: string;
  activeStatusDesc: string;
  activeQuery: string;
  streamedAnswer: string;
  finalAnswer: string;
  sources: SourceChunk[];
  metrics: QueryMetrics | null;
  isSafetyRefused: boolean;
  isLowConfidence: boolean;
  activeLanguage: SupportedLanguage;
  error: string | null;
  isLoading: boolean;
  firstTokenTimeMs: number | null;
}

const initialMetrics: QueryMetrics = {
  query: "",
  detectedLanguage: "en",
  languageName: "English",
  mode: "RAG",
  retrievedCount: 0,
  rerankedCount: 0,
  topScore: 0,
  safetyCheckPassed: true,
  sttTimeMs: 0,
  routingTimeMs: 0,
  safetyTimeMs: 0,
  retrievalTimeMs: 0,
  generationTimeMs: 0,
  timeToFirstTokenMs: 0,
  totalTimeMs: 0,
  model: "gemini-3.6-flash",
};

export function useVaaniPipeline() {
  const [state, setState] = useState<PipelineState>({
    step: "idle",
    statusHistory: [],
    activeStatusTitle: "SYSTEM READY",
    activeStatusDesc: "Awaiting voice or text prompt",
    activeQuery: "",
    streamedAnswer: "",
    finalAnswer: "",
    sources: [],
    metrics: null,
    isSafetyRefused: false,
    isLowConfidence: false,
    activeLanguage: "en",
    error: null,
    isLoading: false,
    firstTokenTimeMs: null,
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const queryStartTimeRef = useRef<number>(0);
  const firstTokenReceivedRef = useRef<boolean>(false);

  const resetPipeline = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setState({
      step: "idle",
      statusHistory: [],
      activeStatusTitle: "SYSTEM READY",
      activeStatusDesc: "Awaiting voice or text prompt",
      activeQuery: "",
      streamedAnswer: "",
      finalAnswer: "",
      sources: [],
      metrics: null,
      isSafetyRefused: false,
      isLowConfidence: false,
      activeLanguage: "en",
      error: null,
      isLoading: false,
      firstTokenTimeMs: null,
    });
  }, []);

  const runQuery = useCallback(
    async (
      queryText: string,
      preferredLang?: SupportedLanguage,
      sttDurationMs?: number
    ) => {
      const trimmed = queryText.trim();
      if (!trimmed) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      queryStartTimeRef.current = performance.now();
      firstTokenReceivedRef.current = false;

      setState((prev) => ({
        ...prev,
        step: "transcribed",
        isLoading: true,
        error: null,
        activeQuery: trimmed,
        streamedAnswer: "",
        finalAnswer: "",
        sources: [],
        metrics: null,
        isSafetyRefused: false,
        isLowConfidence: false,
        firstTokenTimeMs: null,
        activeStatusTitle: "INGESTING QUERY",
        activeStatusDesc: `"${trimmed}"`,
        statusHistory: [
          {
            step: "transcribed",
            title: "Query Ingested",
            description: trimmed,
            timestamp: Date.now(),
          },
        ],
      }));

      try {
        let response = await fetch(""https://hh2-zjgz.onrender.com"https://hh2-zjgz.onrender.com/api/query/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: trimmed,
            preferredLang,
            sttDurationMs,
          }),
          signal: controller.signal,
        }).catch(() => null);

        if (!response || !response.ok) {
          if (!response || response.status === 404) {
            response = await fetch("/query/stream", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                query: trimmed,
                preferredLang,
                sttDurationMs,
              }),
              signal: controller.signal,
            }).catch(() => null);
          }
        }

        if (!response || !response.ok) {
          throw new Error(response ? `Server returned HTTP ${response.status}` : "Unable to reach query endpoint");
        }

        if (!response.body) {
          throw new Error("ReadableStream not supported by browser");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const block of lines) {
            if (!block.trim()) continue;
            const eventMatch = block.match(/^event:\s*(\w+)/m);
            const dataMatch = block.match(/^data:\s*(.+)$/m);

            if (!eventMatch || !dataMatch) continue;

            const eventType = eventMatch[1];
            let data: any;
            try {
              data = JSON.parse(dataMatch[1]);
            } catch {
              continue;
            }

            if (eventType === "status") {
              const statusEvent: PipelineStatusEvent = {
                step: data.step,
                title: data.title,
                description: data.description,
                timestamp: data.timestamp || Date.now(),
              };

              setState((prev) => ({
                ...prev,
                step: data.step,
                activeStatusTitle: data.title,
                activeStatusDesc: data.description || "",
                statusHistory: [...prev.statusHistory, statusEvent],
              }));
            } else if (eventType === "token") {
              if (!firstTokenReceivedRef.current && data.text.trim().length > 0) {
                firstTokenReceivedRef.current = true;
                const ttft = Math.round(performance.now() - queryStartTimeRef.current);
                setState((prev) => ({
                  ...prev,
                  step: "generating",
                  firstTokenTimeMs: ttft,
                  streamedAnswer: prev.streamedAnswer + data.text,
                }));
              } else {
                setState((prev) => ({
                  ...prev,
                  streamedAnswer: prev.streamedAnswer + data.text,
                }));
              }
            } else if (eventType === "done") {
              const payload = data as StreamDonePayload;
              const totalClientTime = Math.round(performance.now() - queryStartTimeRef.current);

              const mergedMetrics: QueryMetrics = {
                ...(payload.metrics || initialMetrics),
                sttTimeMs: sttDurationMs || payload.metrics?.sttTimeMs || 0,
                timeToFirstTokenMs:
                  payload.metrics?.timeToFirstTokenMs ||
                  state.firstTokenTimeMs ||
                  totalClientTime,
                totalTimeMs: totalClientTime,
              };

              setState((prev) => ({
                ...prev,
                step: payload.isSafetyRefused ? "safety_refused" : "ready",
                isLoading: false,
                finalAnswer: payload.answer,
                streamedAnswer: payload.answer,
                sources: payload.sources || [],
                metrics: mergedMetrics,
                isSafetyRefused: payload.isSafetyRefused,
                isLowConfidence: payload.isLowConfidence,
                activeLanguage: payload.language || "en",
                activeStatusTitle: payload.isSafetyRefused
                  ? "SAFETY REFUSAL TRIGGERED"
                  : "ANSWER READY",
                activeStatusDesc: payload.isSafetyRefused
                  ? "Actionable malicious intent blocked"
                  : `First token in ${mergedMetrics.timeToFirstTokenMs}ms • Total: ${(totalClientTime / 1000).toFixed(2)}s`,
              }));
            } else if (eventType === "error") {
              setState((prev) => ({
                ...prev,
                step: "error",
                isLoading: false,
                error: data.message || "An unexpected error occurred",
                activeStatusTitle: "PIPELINE NOTICE",
                activeStatusDesc: data.message || "Error processing request",
              }));
            }
          }
        }
      } catch (err: any) {
        if (err.name === "AbortError") return;
        setState((prev) => ({
          ...prev,
          step: "error",
          isLoading: false,
          error: err?.message || "Failed to communicate with VAANI backend",
          activeStatusTitle: "CONNECTION ERROR",
          activeStatusDesc: err?.message || "Could not reach server",
        }));
      }
    },
    [state.firstTokenTimeMs]
  );

  return {
    state,
    runQuery,
    resetPipeline,
  };
}
