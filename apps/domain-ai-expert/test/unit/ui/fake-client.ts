// A scripted ApiClient for the chat-ui component tests: no network, every call recorded.
import type { ChatRequest, ElementView, FilesResponse, SessionResponse, StreamEvent } from "../../../src/api/index.ts";
import type { ApiClient } from "../../../src/ui/index.ts";

export interface FakeOptions {
  files?: FilesResponse;
  open?: (path: string) => SessionResponse;
  /** Each chat call takes the next script; a script is a list of events or pauses (numbers, in ms). */
  chats?: (StreamEvent | number)[][];
  elements?: Record<string, ElementView>;
}

export interface FakeClient extends ApiClient {
  calls: { opened: string[]; chats: ChatRequest[]; newConversations: number; elements: string[] };
}

const ok = (file: string): SessionResponse => ({ ok: true, summary: { file, statedTriples: 486, inferredTriples: 85, elements: 54, inconsistencies: [], ignoredImports: [] } });

export function fakeClient(options: FakeOptions = {}): FakeClient {
  const chats = [...(options.chats ?? [])];
  const calls: FakeClient["calls"] = { opened: [], chats: [], newConversations: 0, elements: [] };
  return {
    calls,
    files: async () => options.files ?? { root: "data", files: ["acme-v2.owl.ttl", "other/b.ttl"] },
    open: async (path) => {
      calls.opened.push(path);
      return (options.open ?? ok)(path);
    },
    chat: async (request, onEvent) => {
      calls.chats.push(request);
      for (const step of chats.shift() ?? []) {
        if (typeof step === "number") await new Promise((r) => setTimeout(r, step));
        else onEvent(step);
      }
    },
    newConversation: async () => {
      calls.newConversations += 1;
    },
    element: async (iri) => {
      calls.elements.push(iri);
      return options.elements?.[iri];
    },
    exportUrl: "/api/export",
  };
}

export const usage: StreamEvent = { type: "usage", model: "claude-opus-5-5", inputTokens: 1200, outputTokens: 80, cacheReadTokens: 0, cacheWriteTokens: 0, costUsd: 0.0064, elapsedMs: 2300 };

export function answer(text: string, extra: Partial<Extract<StreamEvent, { type: "answer" }>> = {}): StreamEvent {
  return { type: "answer", text, citations: [], flags: { unverified: false, noEvidence: false }, flagged: false, verdicts: [], searches: [], capReached: false, ...extra };
}
