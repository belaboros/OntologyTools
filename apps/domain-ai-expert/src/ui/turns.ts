// One chat turn as the UI holds it, built up from the stream events.
import type { AnswerEvent, ChatRequest, ErrorEvent, StreamEvent, ToolCallEvent, UsageEvent } from "../api/index.ts";

export interface Turn {
  id: number;
  request: ChatRequest;
  toolCalls: ToolCallEvent[];
  text: string;
  answer?: AnswerEvent;
  usage?: UsageEvent;
  error?: ErrorEvent;
}

export function newTurn(id: number, request: ChatRequest): Turn {
  return { id, request, toolCalls: [], text: "" };
}

export function applyEvent(turn: Turn, event: StreamEvent): Turn {
  switch (event.type) {
    case "tool_call":
      return { ...turn, toolCalls: [...turn.toolCalls, event] };
    case "text_delta":
      return { ...turn, text: turn.text + event.text };
    case "answer":
      return { ...turn, answer: event, text: event.text };
    case "usage":
      return { ...turn, usage: event };
    case "error":
      return { ...turn, error: event };
  }
}
