// The SDK adapter (plan 0008, "Claude request"). The API key is read only by the SDK constructor from the
// environment; it is never passed around, logged or returned.
import Anthropic from "@anthropic-ai/sdk";
import { ModelError, type Effort, type ModelClient, type ModelEvent, type ModelRequest } from "./port.ts";

export interface ModelConfig {
  model: string;
  effort: Effort;
  /** Send `fallbacks: "default"` (beta server-side-fallback-2026-07-01) so a refusal is retried server-side. */
  fallbacks: boolean;
  maxTokens: number;
}

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export function buildParams(config: ModelConfig, request: ModelRequest): Anthropic.Beta.Messages.MessageCreateParamsStreaming {
  const params: Anthropic.Beta.Messages.MessageCreateParamsStreaming = {
    model: config.model,
    max_tokens: config.maxTokens,
    stream: true,
    thinking: { type: "adaptive" },
    output_config: { effort: config.effort },
    cache_control: { type: "ephemeral" },
    system: request.system,
    messages: request.messages.slice(),
    tools: request.tools.slice(),
  };
  if (request.noTools) params.tool_choice = { type: "none" };
  if (config.fallbacks) {
    params.betas = [FALLBACK_BETA];
    params.fallbacks = "default";
  }
  return params;
}

/** Maps SDK errors to ModelErrors, most specific first. */
export function toModelError(error: unknown): ModelError {
  if (error instanceof ModelError) return error;
  if (error instanceof Anthropic.AuthenticationError) return new ModelError("auth", "The Claude API rejected the API key (ANTHROPIC_API_KEY missing or invalid).");
  if (error instanceof Anthropic.RateLimitError) return new ModelError("rate_limit", "The Claude API is rate limiting requests; try again in a moment.");
  if (error instanceof Anthropic.APIConnectionError) return new ModelError("connection", "Could not reach the Claude API (network error).");
  if (error instanceof Anthropic.APIError) return new ModelError("api", `The Claude API returned an error (${error.status ?? "no status"}).`);
  if (error instanceof Anthropic.AnthropicError) return new ModelError("auth", "The Claude API client could not start; is ANTHROPIC_API_KEY set?");
  return new ModelError("api", error instanceof Error ? error.message : String(error));
}

export class AnthropicModelClient implements ModelClient {
  private readonly config: ModelConfig;
  private readonly injected: Anthropic | undefined;
  private client: Anthropic | undefined;

  constructor(config: ModelConfig, client?: Anthropic) {
    this.config = config;
    this.injected = client;
  }

  private sdk(): Anthropic {
    this.client ??= this.injected ?? new Anthropic();
    return this.client;
  }

  async *stream(request: ModelRequest): AsyncIterable<ModelEvent> {
    try {
      const stream = this.sdk().beta.messages.stream(buildParams(this.config, request));
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { type: "text_delta", text: event.delta.text };
      }
      yield { type: "final", message: await stream.finalMessage() };
    } catch (error) {
      throw toModelError(error);
    }
  }
}
