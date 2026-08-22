import React from "react";
import { Mic, MessageSquare, Loader2 } from "lucide-react";

interface TranscriptLiveProps {
  isListening: boolean;
  isTranscribing?: boolean;
  finalTranscript: string;
  activeQuery: string;
}

export const TranscriptLive: React.FC<TranscriptLiveProps> = ({
  isListening,
  isTranscribing = false,
  finalTranscript,
  activeQuery,
}) => {
  const displayText = finalTranscript || activeQuery || "";

  if (!displayText && !isListening && !isTranscribing) {
    return null;
  }

  return (
    <div className="w-full max-w-2xl mx-auto my-3 p-3.5 bg-[#0D2E20]/95 border-2 border-[#F4D71A]/40 rounded-lg relative overflow-hidden shadow-lg transition-all">
      <div className="flex items-center justify-between border-b border-[#F4D71A]/20 pb-1.5 mb-2">
        <div className="flex items-center space-x-2">
          {isListening ? (
            <Mic className="w-3.5 h-3.5 text-[#E8168F] animate-pulse" />
          ) : isTranscribing ? (
            <Loader2 className="w-3.5 h-3.5 text-[#F4D71A] animate-spin" />
          ) : (
            <MessageSquare className="w-3.5 h-3.5 text-[#F4D71A]" />
          )}
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#F4D71A] font-bold">
            {isListening
              ? "VOICE CAPTURE IN PROGRESS"
              : isTranscribing
              ? "CONVERTING AUDIO TO TEXT"
              : "YOU SAID"}
          </span>
        </div>
        {isListening && (
          <span className="font-mono text-[9px] bg-[#E8168F] text-[#F7F3E8] px-2 py-0.5 rounded uppercase font-bold tracking-wider animate-pulse">
            ● RECORDING
          </span>
        )}
        {isTranscribing && (
          <span className="font-mono text-[9px] bg-[#F4D71A] text-[#0D2E20] px-2 py-0.5 rounded uppercase font-bold tracking-wider animate-pulse">
            ◌ TRANSCRIBING…
          </span>
        )}
      </div>

      <div className="font-mono text-sm sm:text-base text-[#F7F3E8] leading-relaxed break-words min-h-[24px]">
        {isListening ? (
          <div className="flex items-center space-x-2 text-[#F4D71A]">
            <span className="animate-pulse">●</span>
            <span className="text-[#F7F3E8]/90 italic">Listening to your microphone… Speak your question now.</span>
          </div>
        ) : isTranscribing ? (
          <div className="flex items-center space-x-2 text-[#F4D71A]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="text-[#F7F3E8]/90 italic">Processing audio transcript…</span>
          </div>
        ) : displayText ? (
          <>
            <span className="text-[#F4D71A] mr-1.5 font-bold">&gt;</span>
            <span className="text-[#F7F3E8] font-medium font-sans text-base sm:text-lg">"{displayText}"</span>
          </>
        ) : null}
      </div>
    </div>
  );
};
