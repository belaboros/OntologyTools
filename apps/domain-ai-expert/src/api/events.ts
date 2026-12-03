// The events of one chat turn, streamed as Server-Sent Events by POST /api/chat (plan 0008, HTTP API).
// Shared by the server and the browser, so plain data only.

export interface ChainDto {
  triple: string;
  kind: "inferred" | "stated" | "hypothesis" | "assumption";
  rule?: string;
  children: ChainDto[];
  refutations?: { assumption: string; clash: ClashDto }[];
}

export interface ClashDto {
  rule: string;
  children: ChainDto[];
  refutations?: { assumption: string; clash: ClashDto }[];
}

export interface CitationDto {
  raw: string;
  start: number;
  end: number;
  status: "stated" | "inferred" | "unverified";
  triple?: string;
  iris: string[];
  chain?: ChainDto;
  unconfirmed: boolean;
  dependsOnInconsistency: boolean;
}

export interface VerdictPartDto {
  text: string;
  verdict: "True" | "False" | "Unknown";
  basis: string[];
  note?: string;
}

export interface VerdictTableDto {
  overall: "True" | "False" | "Unknown" | "Partly";
  parts: VerdictPartDto[];
}

export interface ToolCallEvent {
  type: "tool_call";
  id: string;
  name: string;
  input: unknown;
  ok: boolean;
  error?: string;
}

export interface TextDeltaEvent {
  type: "text_delta";
  text: string;
}

export interface AnswerEvent {
  type: "answer";
  text: string;
  citations: CitationDto[];
  notCovered?: string;
  flags: { unverified: boolean; noEvidence: boolean };
  flagged: boolean;
  verdicts: VerdictTableDto[];
  searches: string[][];
  capReached: boolean;
  notice?: string;
}

export interface UsageEvent {
  type: "usage";
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** Estimated cost in USD, or null when the model's price is unknown ("n/a"). */
  costUsd: number | null;
  elapsedMs: number;
}

export interface ErrorEvent {
  type: "error";
  kind: string;
  message: string;
}

export type StreamEvent = ToolCallEvent | TextDeltaEvent | AnswerEvent | UsageEvent | ErrorEvent;
