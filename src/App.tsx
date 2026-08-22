import React, { useState } from "react";
import { Header } from "./components/Header.js";
import { MicButton } from "./components/MicButton.js";
import { StatusChip } from "./components/StatusChip.js";
import { TranscriptLive } from "./components/TranscriptLive.js";
import { AnswerStream } from "./components/AnswerStream.js";
import { SourcesPanel } from "./components/SourcesPanel.js";
import { DebugDrawer } from "./components/DebugDrawer.js";
import { KnowledgeBaseModal } from "./components/KnowledgeBaseModal.js";
import { PromptStarters } from "./components/PromptStarters.js";
import { useVoiceRecorder } from "./hooks/useVoiceRecorder.js";
import { useSpeechSynthesis } from "./hooks/useSpeechSynthesis.js";
import { useVaaniPipeline } from "./hooks/useVaaniPipeline.js";
import { SupportedLanguage } from "./types.js";
import { Send, RotateCcw, AlertCircle, X } from "lucide-react";

export default function App() {
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>("en");
  const [textInput, setTextInput] = useState("");
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [isDatasetOpen, setIsDatasetOpen] = useState(false);

  const { state, runQuery, resetPipeline } = useVaaniPipeline();
  const { speak, stop: stopSpeak, isPlaying: isSpeaking } = useSpeechSynthesis();

  // Unified submission pipeline for Voice & Text
  const submitQuery = (queryText: string, lang?: SupportedLanguage, sttDurationMs?: number) => {
    const trimmed = queryText.trim();
    if (!trimmed || state.isLoading) return;
    stopSpeak();
    runQuery(trimmed, lang || selectedLanguage, sttDurationMs);
  };

  // Called automatically when STT finishes transcribing audio
  const handleVoiceTranscript = (
    transcriptText: string,
    detectedLang?: SupportedLanguage,
    sttDurationMs?: number
  ) => {
    if (transcriptText.trim()) {
      setTextInput(transcriptText);
      const targetLang =
        detectedLang && (detectedLang === "en" || detectedLang === "hi" || detectedLang === "te")
          ? detectedLang
          : selectedLanguage;
      if (detectedLang) {
        setSelectedLanguage(targetLang);
      }
      submitQuery(transcriptText, targetLang, sttDurationMs);
    }
  };

  const {
    status: micStatus,
    isListening,
    isTranscribing,
    isRequestingPermission,
    audioLevel,
    errorMessage: micErrorMessage,
    isSupported: isMicSupported,
    lastTranscript,
    toggleRecording,
    stopRecording,
    clearError: clearMicError,
  } = useVoiceRecorder({
    onTranscript: handleVoiceTranscript,
    preferredLanguage: selectedLanguage,
  });

  const handleMicToggle = () => {
    if (isSpeaking) {
      stopSpeak();
    }
    clearMicError();
    toggleRecording();
  };

  const handleTextSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!textInput.trim() || state.isLoading) return;
    if (isListening) stopRecording();
    submitQuery(textInput);
  };

  const handleSelectPromptStarter = (promptText: string) => {
    setTextInput(promptText);
    if (isListening) stopRecording();
    submitQuery(promptText);
  };

  return (
    <div className="min-h-screen bg-[#14432E] text-[#F7F3E8] relative flex flex-col font-sans selection:bg-[#F4D71A] selection:text-[#0D2E20] bg-grain">
      {/* Corner yellow tick marks matching HH Goa design reference */}
      <div className="corner-tick-tl hidden sm:block" />
      <div className="corner-tick-tr hidden sm:block" />
      <div className="corner-tick-bl hidden sm:block" />
      <div className="corner-tick-br hidden sm:block" />

      {/* Top Header */}
      <Header
        activeLanguage={selectedLanguage}
        onLanguageChange={(lang) => {
          setSelectedLanguage(lang);
          if (isListening) {
            stopRecording();
          }
        }}
        onOpenDebug={() => setIsDebugOpen(true)}
        onOpenDataset={() => setIsDatasetOpen(true)}
        isDebugOpen={isDebugOpen}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col items-center justify-start relative z-10">
        {/* Hero Section */}
        <div className="text-center w-full my-2 sm:my-3 relative">
          {/* Large Serif VAANI Wordmark with Hot Pink Stamp */}
          <div className="relative inline-block my-1 sm:my-2">
            <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-black tracking-tight text-[#F4D71A] uppercase select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
              VAANI
            </h1>
            <span className="absolute -top-3 -right-6 sm:-top-5 sm:-right-8 font-stamp text-3xl sm:text-4xl md:text-5xl text-[#E8168F] font-bold rotate-[-12deg] drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] pointer-events-none select-none">
              {selectedLanguage === "hi" ? "वाणी" : selectedLanguage === "te" ? "వాణి" : "गोवा"}
            </span>
          </div>
        </div>

        {/* Real-time Status Chip */}
        <div className="my-2 flex items-center justify-center">
          <StatusChip
            step={
              isListening
                ? "listening"
                : isTranscribing
                ? "transcribed"
                : state.step
            }
            title={
              isListening
                ? "RECORDING AUDIO"
                : isTranscribing
                ? "UNDERSTANDING SPEECH"
                : state.activeStatusTitle
            }
            description={
              isListening
                ? "Microphone capture active • Tap mic when finished speaking"
                : isTranscribing
                ? "Transcribing voice recording via Sarvam / Gemini STT…"
                : state.activeStatusDesc
            }
            isListening={isListening}
          />
        </div>

        {/* Central Circular Mic Interface */}
        <div className="my-2 w-full flex flex-col items-center justify-center">
          <MicButton
            isListening={isListening}
            isTranscribing={isTranscribing}
            isRequestingPermission={isRequestingPermission}
            audioLevel={audioLevel}
            isLoading={state.isLoading}
            onToggle={handleMicToggle}
            isSupported={isMicSupported}
          />
        </div>

        {/* Explicit Microphone / Speech Error Notice */}
        {micErrorMessage && (
          <div className="w-full max-w-2xl my-2.5 p-3.5 bg-[#D6432E]/20 border-2 border-[#D6432E] rounded-lg text-[#F7F3E8] font-mono text-xs flex items-start justify-between space-x-3 shadow-lg animate-fadeIn">
            <div className="flex items-start space-x-2.5">
              <AlertCircle className="w-4 h-4 text-[#F4D71A] flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#F4D71A] uppercase tracking-wider mb-0.5">
                  Microphone Notice
                </p>
                <p className="text-[#F7F3E8]/90 leading-relaxed">{micErrorMessage}</p>
                <p className="text-[#F7F3E8]/60 text-[11px] mt-1">
                  Tip: You can also type your query directly into the input box below.
                </p>
              </div>
            </div>
            <button
              onClick={clearMicError}
              className="p-1 text-[#F7F3E8]/60 hover:text-[#F4D71A] transition-colors"
              title="Dismiss error notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Recognized Transcript Display */}
        <TranscriptLive
          isListening={isListening}
          isTranscribing={isTranscribing}
          finalTranscript={lastTranscript}
          activeQuery={state.activeQuery}
        />

        {/* Persistent Text Input Bar with Checkerboard Accent */}
        <div className="w-full max-w-2xl mx-auto my-3">
          <form
            onSubmit={handleTextSubmit}
            className="flex items-center bg-[#0D2E20] border-2 border-[#F4D71A]/40 focus-within:border-[#F4D71A] rounded-lg p-1.5 shadow-lg transition-all"
          >
            <span className="font-mono text-[#F4D71A] px-3 font-bold select-none">&gt;</span>
            <input
              id="query-text-input"
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="type your question instead or click prompt starters below…"
              disabled={state.isLoading || isListening || isTranscribing}
              className="flex-1 bg-transparent text-[#F7F3E8] font-mono text-xs sm:text-sm focus:outline-none placeholder:text-[#F7F3E8]/40"
            />

            {/* Submit Button */}
            <div className="p-[2px] rounded checker-border ml-2 flex-shrink-0">
              <button
                id="submit-query-btn"
                type="submit"
                disabled={!textInput.trim() || state.isLoading || isListening || isTranscribing}
                className="px-4 py-2 bg-[#F4D71A] hover:bg-[#ffe234] active:bg-[#e0c410] text-[#0D2E20] font-mono font-bold text-xs uppercase tracking-wider rounded flex items-center space-x-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>ASK</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Reset / Clear Button */}
        {(state.finalAnswer || state.streamedAnswer || state.error) && (
          <div className="my-2">
            <button
              id="reset-pipeline-btn"
              onClick={() => {
                resetPipeline();
                setTextInput("");
                stopSpeak();
                clearMicError();
              }}
              className="flex items-center space-x-1.5 px-3 py-1 bg-[#0D2E20] hover:bg-[#14432E] text-[#F7F3E8]/70 hover:text-[#F4D71A] border border-[#F4D71A]/30 rounded text-xs font-mono uppercase tracking-wider transition-all"
            >
              <RotateCcw className="w-3 h-3" />
              <span>NEW QUESTION</span>
            </button>
          </div>
        )}

        {/* Pipeline Error Notice */}
        {state.error && (
          <div className="w-full max-w-2xl my-3 p-3 bg-[#D6432E]/20 border border-[#D6432E] rounded text-[#F7F3E8] font-mono text-xs text-center">
            {state.error}
          </div>
        )}

        {/* Streamed Answer Component */}
        <AnswerStream
          answer={state.streamedAnswer || state.finalAnswer}
          isStreaming={state.isLoading}
          isSafetyRefused={state.isSafetyRefused}
          isLowConfidence={state.isLowConfidence}
          language={state.activeLanguage}
          metrics={state.metrics}
          onSpeak={speak}
          onStopSpeak={stopSpeak}
          isSpeaking={isSpeaking}
        />

        {/* Grounded Sources Panel (Only for RAG queries with retrieved chunks) */}
        {!state.isSafetyRefused && state.sources.length > 0 && (
          <SourcesPanel sources={state.sources} />
        )}

        {/* Prompt Starters & Benchmarks */}
        <PromptStarters
          onSelect={handleSelectPromptStarter}
          disabled={state.isLoading || isListening || isTranscribing}
        />
      </main>

      {/* Slide-in Telemetry Debug Drawer */}
      <DebugDrawer
        isOpen={isDebugOpen}
        onClose={() => setIsDebugOpen(false)}
        metrics={state.metrics}
        activeQuery={state.activeQuery}
      />

      {/* Knowledge Base Inspector Modal */}
      <KnowledgeBaseModal
        isOpen={isDatasetOpen}
        onClose={() => setIsDatasetOpen(false)}
      />

      {/* Minimal Footer */}
      <footer className="w-full border-t border-[#F4D71A]/20 bg-[#0D2E20] py-3 text-center font-mono text-[11px] text-[#F7F3E8]/60 uppercase tracking-widest relative z-10">
        <span>VAANI • 2:47 PM STUDIO • HACKER HOUSE GOA 2026</span>
      </footer>
    </div>
  );
}
