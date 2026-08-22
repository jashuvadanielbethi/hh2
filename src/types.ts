export type SupportedLanguage = 'en' | 'hi' | 'te';

export type PipelineStep =
  | 'idle'
  | 'listening'
  | 'transcribed'
  | 'safety_checking'
  | 'routing'
  | 'retrieving'
  | 'reranking'
  | 'generating'
  | 'ready'
  | 'safety_refused'
  | 'error';

export interface SourceChunk {
  id: string;
  title: string;
  category: string;
  content: string;
  score: number;
  relevanceRank?: number;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  tags: string[];
}

export interface QueryMetrics {
  query: string;
  detectedLanguage: string;
  languageName: string;
  mode: 'RAG' | 'DIRECT_LLM' | 'SAFETY_BLOCKED';
  retrievedCount: number;
  rerankedCount: number;
  topScore: number;
  safetyCheckPassed: boolean;
  sttTimeMs?: number;
  transcribeTimeMs?: number;
  routingTimeMs?: number;
  safetyTimeMs?: number;
  retrievalTimeMs?: number;
  generationTimeMs?: number;
  timeToFirstTokenMs?: number;
  ttsFirstAudioMs?: number;
  totalTimeMs?: number;
  model: string;
}

export interface StreamDonePayload {
  answer: string;
  sources: SourceChunk[];
  metrics: QueryMetrics;
  isSafetyRefused: boolean;
  isLowConfidence: boolean;
  language: SupportedLanguage;
}

export interface PipelineStatusEvent {
  step: PipelineStep;
  title: string;
  description?: string;
  timestamp: number;
  data?: any;
}
