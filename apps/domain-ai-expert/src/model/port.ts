// The model-client port (domain-ai-expert/ADR-0004): one streaming Messages API request in, text deltas
// and the final message out. Every failure is a ModelError, so callers never see SDK error classes.
import type Anthropic from "@anthropic-ai/sdk";

export type MessageParam = Anthropic.Beta.BetaMessageParam;
export type Message = Anthropic.Beta.BetaMessage;
export type ToolDefinition = Anthropic.Beta.BetaTool;
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface ModelRequest {
  system: string;
  tools: readonly ToolDefinition[];
  messages: readonly MessageParam[];
  /** The final request after the tool-call cap: the model may not call tools (FR-6). The tools stay
   *  defined, because the history holds tool_use blocks and the cached prefix stays intact. */
  noTools?: boolean;
}

export type ModelEvent = { type: "text_delta"; text: string } | { type: "final"; message: Message };

export interface ModelClient {
  stream(request: ModelRequest): AsyncIterable<ModelEvent>;
}

export type ModelErrorKind = "auth" | "rate_limit" | "api" | "connection" | "replay";

export class ModelError extends Error {
  readonly kind: ModelErrorKind;

  constructor(kind: ModelErrorKind, message: string) {
    super(message);
    this.name = "ModelError";
    this.kind = kind;
  }
}
