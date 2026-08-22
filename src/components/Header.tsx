import React from "react";
import { SupportedLanguage } from "../types.js";
import { Database } from "lucide-react";

interface HeaderProps {
  activeLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onOpenDebug?: () => void;
  onOpenDataset: () => void;
  isDebugOpen?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeLanguage,
  onLanguageChange,
  onOpenDataset,
}) => {
  const languages: { code: SupportedLanguage; label: string; script: string }[] = [
    { code: "en", label: "EN", script: "English" },
    { code: "hi", label: "HI", script: "हिंदी" },
    { code: "te", label: "TE", script: "తెలుగు" },
  ];

  return (
    <header className="w-full border-b border-[#F4D71A]/20 bg-[#0D2E20]/90 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
        {/* Left: Studio & Hacker House Branding */}
        <div className="flex items-center space-x-3">
          <div className="flex flex-col">
            <span className="font-mono text-xs tracking-widest text-[#F4D71A] font-bold uppercase">
              2:47 PM STUDIO
            </span>
          </div>
        </div>

        {/* Center: Language Switcher with Stamp effect */}
        <div className="flex items-center space-x-1 bg-[#14432E] p-1 border border-[#F4D71A]/30 rounded">
          <span className="font-mono text-[10px] text-[#F4D71A] uppercase px-1.5 hidden sm:inline-block">
            LANG:
          </span>
          {languages.map((l) => {
            const isSelected = activeLanguage === l.code;
            return (
              <button
                key={l.code}
                id={`lang-btn-${l.code}`}
                onClick={() => onLanguageChange(l.code)}
                className={`relative px-2.5 py-1 text-xs font-mono font-bold uppercase transition-all duration-150 rounded ${
                  isSelected
                    ? "bg-[#F4D71A] text-[#0D2E20] shadow-[0_0_12px_rgba(244,215,26,0.4)]"
                    : "text-[#F7F3E8]/70 hover:text-[#F4D71A] hover:bg-[#164631]"
                }`}
              >
                <span>{l.label}</span>
                {isSelected && (
                  <span className="absolute -top-2 -right-1 font-stamp text-[11px] text-[#E8168F] font-bold rotate-[-12deg] pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                    {l.script}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Actions: Dataset Inspector */}
        <div className="flex items-center space-x-2.5">
          <button
            id="view-dataset-btn"
            onClick={onOpenDataset}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#14432E] hover:bg-[#164631] border border-[#F4D71A]/40 text-[#F4D71A] text-xs font-mono uppercase tracking-wider rounded transition-all"
            title="Inspect 8 Pre-Embedded Knowledge Documents"
          >
            <Database className="w-3.5 h-3.5" />
            <span>KNOWLEDGE BASE</span>
          </button>
        </div>
      </div>
    </header>
  );
};
