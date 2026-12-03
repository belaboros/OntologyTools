// HTTP routes, request bodies and responses shared by the server and the browser (plan 0008, HTTP API).
import type { ChainDto, ClashDto } from "./events.ts";

export const ROUTES = {
  files: "/api/files",
  session: "/api/session",
  chat: "/api/chat",
  newConversation: "/api/conversation/new",
  element: "/api/element",
  export: "/api/export",
} as const;

export interface FilesResponse {
  root: string;
  files: string[];
  /** The file given on the command line, if any: the browser opens it at once. */
  initial?: string;
}

export interface SessionRequest {
  path: string;
}

export interface SessionSummary {
  file: string;
  statedTriples: number;
  inferredTriples: number;
  elements: number;
  inconsistencies: ClashDto[];
  ignoredImports: string[];
}

export type SessionResponse = { ok: true; summary: SessionSummary } | { ok: false; error: string; line?: number };

export interface ChatRequest {
  message: string;
  /** Teacher level 1-3 (FR-14). */
  level: number;
  showTechnical: boolean;
}

export interface ElementTriple {
  triple: string;
  status: "stated" | "inferred";
  chain?: ChainDto;
}

export interface ElementView {
  element: string;
  label?: string;
  triples: ElementTriple[];
}
