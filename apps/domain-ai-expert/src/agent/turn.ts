// One conversation turn as a bounded tool loop (FR-6, FR-10, FR-17, plan 0008 "Ask"). The model searches
// and explains; the tools, the reasoner and the citation verifier decide what is true.
import type Anthropic from "@anthropic-ai/sdk";
import type { AnswerEvent, StreamEvent, VerdictTableDto } from "../api/index.ts";
import { verifyAnswer } from "../citations/index.ts";
import { ModelError, type Message, type ModelClient } from "../model/index.ts";
import { runTool, TOOL_DEFINITIONS, type Evidence, type ToolScope } from "../tools/index.ts";
import type { Conversation } from "./conversation.ts";
import { estimateCost, type Price, type TokenCounts } from "./pricing.ts";
import { SYSTEM_PROMPT } from "./prompt.ts";

export interface AgentConfig {
  maxToolCalls: number;
  model: string;
  price?: Price;
}

export interface AgentDeps {
  model: ModelClient;
  evidence: Evidence;
  config: AgentConfig;
}

export interface TurnInput {
  message: string;
  scope: ToolScope;
  /** A mid-conversation system message (teacher level changes), sent after the user message. */
  systemNote?: string;
}

type Emit = (event: StreamEvent) => void;

interface TurnState {
  toolCalls: number;
  capReached: boolean;
  texts: string[];
  verdicts: VerdictTableDto[];
  searches: string[][];
  tokens: TokenCounts;
}

const TOOLS = TOOL_DEFINITIONS as unknown as Anthropic.Beta.BetaTool[];

class TurnStop extends Error {
  readonly kind: string;

  constructor(kind: string, message: string) {
    super(message);
    this.kind = kind;
  }
}

function addUsage(state: TurnState, usage: Message["usage"]): void {
  state.tokens.inputTokens += usage.input_tokens;
  state.tokens.outputTokens += usage.output_tokens;
  state.tokens.cacheReadTokens += usage.cache_read_input_tokens ?? 0;
  state.tokens.cacheWriteTokens += usage.cache_creation_input_tokens ?? 0;
}

function textOf(message: Message): string {
  return message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

function record(state: TurnState, name: string, input: unknown, output: unknown): void {
  if (name === "search") state.searches.push((input as { terms: string[] }).terms);
  if (name === "check_statement") {
    const out = output as VerdictTableDto;
    state.verdicts.push({ overall: out.overall, parts: out.parts.map(({ text, verdict, basis, note }) => (note === undefined ? { text, verdict, basis } : { text, verdict, basis, note })) });
  }
}

function toolResults(deps: AgentDeps, input: TurnInput, state: TurnState, message: Message, emit: Emit): Anthropic.Beta.BetaToolResultBlockParam[] {
  const uses = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
  return uses.map((use) => {
    if (state.capReached || state.toolCalls >= deps.config.maxToolCalls) {
      state.capReached = true;
      return { type: "tool_result", tool_use_id: use.id, is_error: true, content: "Not run: the tool-call cap for this answer is reached. Answer from the evidence gathered so far." };
    }
    state.toolCalls += 1;
    const result = runTool(deps.evidence, input.scope, use.name, use.input);
    emit(result.ok ? { type: "tool_call", id: use.id, name: use.name, input: use.input, ok: true } : { type: "tool_call", id: use.id, name: use.name, input: use.input, ok: false, error: result.error });
    if (!result.ok) return { type: "tool_result", tool_use_id: use.id, is_error: true, content: result.error };
    record(state, use.name, use.input, result.output);
    return { type: "tool_result", tool_use_id: use.id, content: JSON.stringify(result.output) };
  });
}

/** One model request; returns the final message, streaming its text. */
async function step(deps: AgentDeps, conversation: Conversation, state: TurnState, emit: Emit): Promise<Message> {
  let final: Message | undefined;
  for await (const event of deps.model.stream({ system: SYSTEM_PROMPT, tools: TOOLS, messages: conversation.messages(), noTools: state.capReached })) {
    if (event.type === "text_delta") emit(event);
    else final = event.message;
  }
  if (!final) throw new TurnStop("api", "The model stream ended without a message.");
  addUsage(state, final.usage);
  if (final.stop_reason === "refusal") throw new TurnStop("refusal", "Claude declined to answer this request.");
  if (final.stop_reason === "max_tokens") throw new TurnStop("max_tokens", "The answer was cut off at the output limit; try a narrower question.");
  return final;
}

function answerEvent(deps: AgentDeps, state: TurnState): AnswerEvent {
  const verified = verifyAnswer(deps.evidence.ontology, deps.evidence.reasoning, state.texts.filter((t) => t.length > 0).join("\n\n"));
  const event: AnswerEvent = {
    type: "answer", text: verified.text, citations: verified.citations, flags: verified.flags, flagged: verified.flagged,
    verdicts: state.verdicts, searches: state.searches, capReached: state.capReached,
  };
  if (verified.notCovered !== undefined) event.notCovered = verified.notCovered;
  if (state.capReached) event.notice = `The cap of ${deps.config.maxToolCalls} tool calls per answer was reached; this answer uses the evidence gathered so far.`;
  return event;
}

async function loop(deps: AgentDeps, conversation: Conversation, input: TurnInput, state: TurnState, emit: Emit): Promise<void> {
  for (;;) {
    const finalRequest = state.capReached;
    const message = await step(deps, conversation, state, emit);
    conversation.push({ role: "assistant", content: message.content });
    state.texts.push(textOf(message));
    // Every tool_use block gets a tool_result, even in the final request, so the history stays valid.
    const results = toolResults(deps, input, state, message, emit);
    if (results.length > 0) conversation.push({ role: "user", content: results });
    if (finalRequest || message.stop_reason !== "tool_use" || results.length === 0) return;
    if (state.toolCalls >= deps.config.maxToolCalls) state.capReached = true;
  }
}

export async function runTurn(deps: AgentDeps, conversation: Conversation, input: TurnInput, emit: Emit): Promise<void> {
  const started = performance.now();
  const before = conversation.messages().length;
  const state: TurnState = { toolCalls: 0, capReached: false, texts: [], verdicts: [], searches: [], tokens: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } };
  conversation.push({ role: "user", content: input.message });
  if (input.systemNote) conversation.push({ role: "system", content: input.systemNote });
  try {
    await loop(deps, conversation, input, state, emit);
    emit(answerEvent(deps, state));
  } catch (error) {
    conversation.truncate(before);
    const kind = error instanceof ModelError || error instanceof TurnStop ? error.kind : "internal";
    emit({ type: "error", kind, message: error instanceof Error ? error.message : String(error) });
  }
  const costUsd = deps.config.price ? estimateCost(deps.config.price, state.tokens) : null;
  emit({ type: "usage", model: deps.config.model, ...state.tokens, costUsd, elapsedMs: Math.round(performance.now() - started) });
}
