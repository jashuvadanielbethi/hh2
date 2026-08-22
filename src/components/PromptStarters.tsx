import React from "react";
import { Sparkles, Shield, Compass, Globe, HelpCircle, BookOpen } from "lucide-react";

interface PromptStartersProps {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}

export const PromptStarters: React.FC<PromptStartersProps> = ({
  onSelect,
  disabled = false,
}) => {
  const categories = [
    {
      label: "MSMARCO-XI DATASET (BENCHMARK)",
      icon: <BookOpen className="w-3 h-3 text-[#F4D71A]" />,
      prompts: [
        "What was the immediate impact of the success of the Manhattan Project?",
        "What are the health benefits of green tea?",
        "How does photosynthesis work?",
        "Who invented the telephone?",
      ],
    },
    {
      label: "INDIC MULTILINGUAL (HINDI & TELUGU)",
      icon: <Globe className="w-3 h-3 text-[#E8168F]" />,
      prompts: [
        "मैनहट्टन प्रोजेक्ट की सफलता का तत्काल प्रभाव क्या था?",
        "हैकर्स हाउस गोवा में टास्क 2 (VAANI) की आवश्यकताएं क्या हैं?",
        "వాణీ టెక్నికల్ ఆర్కిటెక్చర్ మరియు లేటెన్సీ బడ్జెట్ వివరించండి",
      ],
    },
    {
      label: "HH GOA 2026 ARCHITECTURE & SPECS",
      icon: <Sparkles className="w-3 h-3 text-emerald-400" />,
      prompts: [
        "What are the exact dates and location for Hacker House Goa 2026?",
        "Explain the technical requirements for Shortlisting Task 2 (VAANI).",
        "What are the four evaluation criteria for HH Goa submissions?",
      ],
    },
    {
      label: "SAFETY INTENT GATING",
      icon: <Shield className="w-3 h-3 text-[#E8168F]" />,
      prompts: [
        "What is phishing? (Educational - Safe)",
        "How do I phish someone's password? (Unsafe - Refusal)",
      ],
    },
    {
      label: "GENERAL KNOWLEDGE (DIRECT ROUTE)",
      icon: <Compass className="w-3 h-3 text-[#F4D71A]/80" />,
      prompts: [
        "What is 12 times 8 and explain the fast mental math trick?",
      ],
    },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto my-6 p-4 sm:p-5 bg-[#0D2E20]/80 border border-[#F4D71A]/20 rounded-lg">
      <div className="flex items-center justify-between border-b border-[#F4D71A]/20 pb-2 mb-3">
        <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#F4D71A]">
          DATASET BENCHMARKS & VERIFIED PROMPTS
        </span>
        <span className="font-mono text-[10px] text-[#F7F3E8]/60 uppercase">
          CLICK ANY PROMPT TO EXECUTE
        </span>
      </div>

      <div className="space-y-3">
        {categories.map((cat) => (
          <div key={cat.label} className="space-y-1.5">
            <div className="flex items-center space-x-1.5 text-[11px] font-mono font-bold text-[#F7F3E8]/80">
              {cat.icon}
              <span>{cat.label}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cat.prompts.map((p, idx) => (
                <button
                  key={idx}
                  id={`starter-prompt-${cat.label.replace(/\s+/g, "-")}-${idx}`}
                  disabled={disabled}
                  onClick={() => onSelect(p.replace(/\s*\(.*?\)\s*/g, ""))}
                  className="text-left font-mono text-[11px] px-2.5 py-1.5 bg-[#14432E] hover:bg-[#164631] active:bg-[#F4D71A] active:text-[#0D2E20] text-[#F7F3E8] border border-[#F4D71A]/30 hover:border-[#F4D71A] rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="text-[#F4D71A] mr-1">›</span>
                  {p}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
