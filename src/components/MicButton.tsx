import React from "react";
import { Mic, MicOff, Square, Loader2 } from "lucide-react";

interface MicButtonProps {
  isListening: boolean;
  isTranscribing?: boolean;
  isRequestingPermission?: boolean;
  audioLevel: number;
  isLoading: boolean;
  onToggle: () => void;
  disabled?: boolean;
  isSupported?: boolean;
}

export const MicButton: React.FC<MicButtonProps> = ({
  isListening,
  isTranscribing = false,
  isRequestingPermission = false,
  audioLevel,
  isLoading,
  onToggle,
  disabled = false,
  isSupported = true,
}) => {
  // Waveform bars count
  const bars = [16, 28, 42, 65, 90, 60, 85, 45, 25, 18];

  const getSubtext = () => {
    if (!isSupported) {
      return "MICROPHONE NOT AVAILABLE • USE TEXT INPUT";
    }
    if (isRequestingPermission) {
      return "ALLOW MICROPHONE IN PROMPT…";
    }
    if (isListening) {
      return "● LISTENING… TAP TO STOP";
    }
    if (isTranscribing) {
      return "◌ UNDERSTANDING YOUR VOICE…";
    }
    if (isLoading) {
      return "◌ PREPARING YOUR ANSWER…";
    }
    return "ASK VAANI • TAP MIC TO SPEAK";
  };

  return (
    <div className="relative flex flex-col items-center justify-center py-4">
      {/* Outer audio ripple waves when actively listening */}
      {isListening && (
        <>
          <div
            className="absolute rounded-full border-2 border-[#E8168F] opacity-75 animate-ping pointer-events-none"
            style={{
              width: `${120 + audioLevel * 0.8}px`,
              height: `${120 + audioLevel * 0.8}px`,
            }}
          />
          <div
            className="absolute rounded-full border border-[#F4D71A] opacity-50 pointer-events-none transition-all duration-75"
            style={{
              width: `${110 + audioLevel * 1.2}px`,
              height: `${110 + audioLevel * 1.2}px`,
            }}
          />
        </>
      )}

      {/* Primary Mic Button */}
      <button
        id="vaani-mic-button"
        onClick={onToggle}
        disabled={disabled || !isSupported || isTranscribing || isRequestingPermission}
        aria-label={
          !isSupported
            ? "Voice Input Not Supported"
            : isListening
            ? "Stop Listening"
            : "Start Voice Input"
        }
        title={
          !isSupported
            ? "Microphone recording is not supported in this browser."
            : isListening
            ? "Click to finish recording"
            : "Click to speak"
        }
        className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all duration-300 transform focus:outline-none ${
          !isSupported
            ? "bg-[#0D2E20] text-[#F7F3E8]/40 border-2 border-[#F7F3E8]/20 cursor-not-allowed"
            : isListening
            ? "bg-[#E8168F] text-[#F7F3E8] scale-110 hotpink-pulse-glow border-4 border-[#F4D71A]"
            : isTranscribing || isRequestingPermission
            ? "bg-[#F4D71A]/80 text-[#0D2E20] cursor-wait animate-pulse border-2 border-[#0D2E20]"
            : isLoading
            ? "bg-[#F4D71A]/70 text-[#0D2E20] opacity-90 border-2 border-[#0D2E20]"
            : "bg-[#F4D71A] hover:bg-[#ffe33b] text-[#0D2E20] gold-pulse-glow hover:scale-105 active:scale-95 border-2 border-[#0D2E20]"
        }`}
      >
        {!isSupported ? (
          <MicOff className="w-10 h-10 sm:w-12 sm:h-12" />
        ) : isTranscribing || isRequestingPermission ? (
          <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 animate-spin text-[#0D2E20]" />
        ) : isListening ? (
          <Square className="w-9 h-9 fill-current animate-pulse text-[#F7F3E8]" />
        ) : (
          <Mic className="w-10 h-10 sm:w-12 sm:h-12" />
        )}
      </button>

      {/* Audio Reactive Equalizer Bars */}
      {isListening && (
        <div className="flex items-center space-x-1 mt-4 h-8 px-4 py-1 bg-[#0D2E20]/80 rounded-full border border-[#E8168F]/50">
          {bars.map((baseHeight, idx) => {
            const dynamicHeight = Math.max(
              6,
              Math.min(28, (baseHeight * (audioLevel + 20)) / 100)
            );
            return (
              <span
                key={idx}
                className="w-1 bg-[#F4D71A] rounded-full transition-all duration-75"
                style={{
                  height: `${dynamicHeight}px`,
                  backgroundColor: idx % 3 === 0 ? "#E8168F" : "#F4D71A",
                }}
              />
            );
          })}
        </div>
      )}

      {/* State label */}
      <span className="font-mono text-xs text-[#F4D71A] uppercase tracking-wider mt-3 font-semibold text-center">
        {getSubtext()}
      </span>
    </div>
  );
};
