import React, { useState } from "react";
import { Copy, Check, Volume2, VolumeX, ShieldAlert, Sparkles, HelpCircle, Zap } from "lucide-react";
import { SupportedLanguage, QueryMetrics } from "../types.js";

interface AnswerStreamProps {
  answer: string;
  isStreaming: boolean;
  isSafetyRefused: boolean;
  isLowConfidence: boolean;
  language: SupportedLanguage;
  metrics?: QueryMetrics | null;
  onSpeak: (text: string, lang: SupportedLanguage) => void;
  onStopSpeak: () => void;
  isSpeaking: boolean;
}

export const AnswerStream: React.FC<AnswerStreamProps> = ({
  answer,
  isStreaming,
  isSafetyRefused,
  isLowConfidence,
  language,
  metrics,
  onSpeak,
  onStopSpeak,
  isSpeaking,
}) => {
  const [copied, setCopied] = useState(false);

  if (!answer && !isStreaming) return null;

  const handleCopy = () => {
    if (!answer) return;
    navigator.clipboard.writeText(answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAudioToggle = () => {
    if (isSpeaking) {
      onStopSpeak();
    } else if (answer) {
      onSpeak(answer, language);
    }
  };

  return (
    <div
      className={`w-full max-w-3xl mx-auto my-4 p-5 sm:p-6 rounded-lg transition-all duration-300 ${
        isSafetyRefused
          ? "bg-[#1f0e17] border-2 border-[#E8168F] shadow-[0_0_25px_rgba(232,22,143,0.3)]"
          : isLowConfidence
          ? "bg-[#183627] border border-[#F4D71A]/40"
          : "bg-[#0D2E20] border-2 border-[#F4D71A]/40 shadow-xl"
      }`}
    >
      {/* Top Banner with Action Buttons */}
      <div className="flex items-center justify-between border-b border-[#F4D71A]/20 pb-3 mb-4">
        <div className="flex items-center space-x-2">
          {isSafetyRefused ? (
            <div className="flex items-center space-x-1.5 text-[#E8168F]">
              <ShieldAlert className="w-4 h-4" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider">
                SAFETY POLICY TRIGGERED
              </span>
            </div>
          ) : isLowConfidence ? (
            <div className="flex items-center space-x-1.5 text-[#F4D71A]">
              <HelpCircle className="w-4 h-4" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider">
                LOW DATASET CONFIDENCE
              </span>
            </div>
          ) : (
            <div className="flex items-center space-x-1.5 text-[#F4D71A]">
              <Sparkles className="w-4 h-4" />
              <span className="font-mono text-xs font-bold uppercase tracking-wider">
                VAANI RESPONSE
              </span>
            </div>
          )}
        </div>

        {/* Action icons: Copy & Voice Playback */}
        <div className="flex items-center space-x-2">
          {answer && (
            <>
              <button
                id="tts-speak-btn"
                onClick={handleAudioToggle}
                className={`flex items-center space-x-1.5 px-2.5 py-1 text-xs font-mono rounded border transition-all ${
                  isSpeaking
                    ? "bg-[#E8168F] text-[#F7F3E8] border-[#E8168F] animate-pulse"
                    : "bg-[#14432E] hover:bg-[#164631] text-[#F4D71A] border-[#F4D71A]/30"
                }`}
                title={isSpeaking ? "Stop Voice Playback" : "Listen via Text-To-Speech"}
              >
                {isSpeaking ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>STOP</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>SPEAK</span>
                  </>
                )}
              </button>

              <button
                id="copy-answer-btn"
                onClick={handleCopy}
                className="flex items-center space-x-1 px-2.5 py-1 bg-[#14432E] hover:bg-[#164631] text-[#F7F3E8]/80 hover:text-[#F4D71A] text-xs font-mono rounded border border-[#F4D71A]/30 transition-all"
                title="Copy Answer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#F4D71A]" />
                    <span className="text-[#F4D71A]">COPIED</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>COPY</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Answer Body Text */}
      <div className="relative text-[#F7F3E8] text-base sm:text-lg leading-relaxed whitespace-pre-wrap font-sans selection:bg-[#F4D71A] selection:text-[#0D2E20]">
        {answer}
        {isStreaming && (
          <span className="inline-block w-2.5 h-5 bg-[#F4D71A] ml-1 animate-pulse align-middle" />
        )}
      </div>

      {/* Real Latency Badge */}
      {metrics && metrics.timeToFirstTokenMs !== undefined && metrics.timeToFirstTokenMs > 0 && (
        <div className="mt-4 pt-3 border-t border-[#F4D71A]/10 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#F7F3E8]/60">
          <div className="flex items-center space-x-2">
            <span className="flex items-center text-[#F4D71A] font-bold">
              <Zap className="w-3 h-3 mr-1 text-[#F4D71A]" />
              First Token: {metrics.timeToFirstTokenMs}ms
            </span>
            {metrics.sttTimeMs ? (
              <span>• STT: {metrics.sttTimeMs}ms</span>
            ) : null}
            {metrics.retrievalTimeMs ? (
              <span>• RAG Search: {metrics.retrievalTimeMs}ms</span>
            ) : null}
          </div>
          <span className="bg-[#14432E] px-2 py-0.5 rounded text-emerald-400 font-bold border border-emerald-500/20">
            {metrics.timeToFirstTokenMs <= 4000 ? "≤ 4s TARGET MET" : "OPTIMIZED"}
          </span>
        </div>
      )}
    </div>
  );
};
