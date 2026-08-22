import React, { useState } from "react";
import { SourceChunk } from "../types.js";
import { ChevronDown, ChevronRight, FileText, ExternalLink, Bookmark } from "lucide-react";

interface SourcesPanelProps {
  sources: SourceChunk[];
}

export const SourcesPanel: React.FC<SourcesPanelProps> = ({ sources }) => {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(0);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="w-full max-w-3xl mx-auto my-4 bg-[#0D2E20]/90 border border-[#F4D71A]/30 rounded-lg p-4 sm:p-5">
      <div className="flex items-center justify-between border-b border-[#F4D71A]/20 pb-2.5 mb-3">
        <div className="flex items-center space-x-2">
          <Bookmark className="w-4 h-4 text-[#F4D71A]" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#F4D71A]">
            RETRIEVED SOURCES ({sources.length})
          </span>
        </div>
        <span className="font-mono text-[10px] text-[#F7F3E8]/60 uppercase">
          RE-RANKED TOP CANDIDATES
        </span>
      </div>

      <div className="space-y-2">
        {sources.map((chunk, index) => {
          const isExpanded = expandedIndex === index;
          const scorePercent = Math.round(chunk.score * 100);

          return (
            <div
              key={chunk.id || index}
              className={`border rounded transition-all duration-200 ${
                isExpanded
                  ? "border-[#F4D71A]/60 bg-[#14432E]/90"
                  : "border-[#F4D71A]/20 bg-[#0D2E20]/60 hover:border-[#F4D71A]/40"
              }`}
            >
              {/* Row Header */}
              <button
                id={`source-item-${index}`}
                onClick={() => setExpandedIndex(isExpanded ? null : index)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left focus:outline-none"
              >
                <div className="flex items-center space-x-3 overflow-hidden">
                  <span className="font-mono text-xs text-[#F4D71A] font-bold">
                    0{index + 1}
                  </span>
                  <FileText className="w-3.5 h-3.5 text-[#F4D71A]/70 flex-shrink-0" />
                  <span className="font-mono text-xs text-[#F7F3E8] font-medium truncate">
                    {chunk.title}
                  </span>
                  <span className="hidden sm:inline-block font-mono text-[9px] text-[#F7F3E8]/50 px-1.5 py-0.5 bg-[#0D2E20] border border-[#F4D71A]/20 rounded">
                    {chunk.category}
                  </span>
                </div>

                <div className="flex items-center space-x-2.5 flex-shrink-0">
                  <span className="font-mono text-[11px] px-2 py-0.5 bg-[#E8168F]/20 border border-[#E8168F] text-[#F7F3E8] rounded font-bold">
                    {scorePercent}% SIMILARITY
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-[#F4D71A]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-[#F4D71A]/70" />
                  )}
                </div>
              </button>

              {/* Expandable Chunk Content */}
              {isExpanded && (
                <div className="px-4 py-3 border-t border-[#F4D71A]/20 bg-[#0A2419]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] text-[#E8168F] font-bold uppercase tracking-wider">
                      CHUNK PASSAGE TEXT
                    </span>
                    <span className="font-mono text-[10px] text-[#F4D71A]">
                      ID: {chunk.id}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[#F7F3E8]/90 leading-relaxed bg-[#0D2E20] p-3 rounded border border-[#F4D71A]/20">
                    {chunk.content}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
