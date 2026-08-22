import React, { useEffect, useState } from "react";
import { PipelineStep } from "../types.js";
import { Check, AlertTriangle, Disc, Cpu, Compass, Sparkles } from "lucide-react";

interface StatusChipProps {
  step: PipelineStep;
  title: string;
  description?: string;
  isListening: boolean;
}

export const StatusChip: React.FC<StatusChipProps> = ({
  step,
  title,
  description,
  isListening,
}) => {
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 260);
    return () => clearTimeout(t);
  }, [step, title]);

  const getStepVisuals = () => {
    if (isListening || step === "listening") {
      return {
        badgeBg: "bg-[#D6432E]/20 border-[#D6432E]",
        textColor: "text-[#F7F3E8]",
        icon: <span className="w-2 h-2 rounded-full bg-[#D6432E] animate-ping inline-block mr-2" />,
        label: "● LISTENING",
        accentBorder: "border-[#D6432E]",
      };
    }

    switch (step) {
      case "transcribed":
        return {
          badgeBg: "bg-[#F4D71A]/10 border-[#F4D71A]",
          textColor: "text-[#F4D71A]",
          icon: <Check className="w-3.5 h-3.5 text-[#F4D71A] mr-1.5" />,
          label: "✓ TRANSCRIBED",
          accentBorder: "border-[#F4D71A]",
        };
      case "safety_checking":
        return {
          badgeBg: "bg-[#E8168F]/15 border-[#E8168F]",
          textColor: "text-[#E8168F]",
          icon: <Cpu className="w-3.5 h-3.5 text-[#E8168F] animate-spin mr-1.5" />,
          label: "● SAFETY CHECK…",
          accentBorder: "border-[#E8168F]",
        };
      case "safety_refused":
        return {
          badgeBg: "bg-[#E8168F]/25 border-[#E8168F]",
          textColor: "text-[#F7F3E8]",
          icon: <AlertTriangle className="w-3.5 h-3.5 text-[#E8168F] mr-1.5" />,
          label: "⚠ SAFETY REFUSAL",
          accentBorder: "border-[#E8168F] shadow-[0_0_15px_rgba(232,22,143,0.4)]",
        };
      case "routing":
        return {
          badgeBg: "bg-[#F4D71A]/10 border-[#F4D71A]",
          textColor: "text-[#F4D71A]",
          icon: <Compass className="w-3.5 h-3.5 text-[#F4D71A] animate-pulse mr-1.5" />,
          label: "● ROUTING QUERY…",
          accentBorder: "border-[#F4D71A]",
        };
      case "retrieving":
      case "reranking":
        return {
          badgeBg: "bg-[#F4D71A]/15 border-[#F4D71A]",
          textColor: "text-[#F4D71A]",
          icon: <Disc className="w-3.5 h-3.5 text-[#F4D71A] animate-spin mr-1.5" />,
          label: "● VECTOR RETRIEVAL (RAG)",
          accentBorder: "border-[#F4D71A]",
        };
      case "generating":
        return {
          badgeBg: "bg-[#F4D71A]/20 border-[#F4D71A]",
          textColor: "text-[#F4D71A]",
          icon: <Sparkles className="w-3.5 h-3.5 text-[#F4D71A] animate-pulse mr-1.5" />,
          label: "● GENERATING ANSWER…",
          accentBorder: "border-[#F4D71A]",
        };
      case "ready":
        return {
          badgeBg: "bg-[#14432E] border-[#F4D71A]",
          textColor: "text-[#F4D71A]",
          icon: <Check className="w-3.5 h-3.5 text-[#F4D71A] mr-1.5" />,
          label: "✓ ANSWER READY",
          accentBorder: "border-[#F4D71A] shadow-[0_0_12px_rgba(244,215,26,0.35)]",
        };
      default:
        return {
          badgeBg: "bg-[#0D2E20] border-[#F4D71A]/30",
          textColor: "text-[#F7F3E8]/80",
          icon: <span className="w-2 h-2 rounded-full bg-[#F4D71A]/60 mr-2" />,
          label: "SYSTEM READY",
          accentBorder: "border-[#F4D71A]/30",
        };
    }
  };

  const visuals = getStepVisuals();

  return (
    <div
      className={`inline-flex flex-col items-start px-3.5 py-1.5 rounded border transition-all duration-200 ${
        visuals.badgeBg
      } ${visuals.accentBorder} ${
        flash ? "bg-[#F4D71A]/30 scale-[1.02] shadow-[0_0_20px_rgba(244,215,26,0.5)]" : ""
      }`}
    >
      <div className="flex items-center font-mono text-[11px] font-bold tracking-widest uppercase">
        {visuals.icon}
        <span className={visuals.textColor}>{visuals.label}</span>
      </div>
      {description && (
        <span className="font-mono text-[10px] text-[#F7F3E8]/70 mt-0.5 max-w-sm truncate">
          {description}
        </span>
      )}
    </div>
  );
};
