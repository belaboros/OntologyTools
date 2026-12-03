// A session (FR-13, FR-14, FR-16, FR-18, FR-20): the loaded ontology with its reasoning, the conversation,
// the teacher level, and the transcript for the export. One file per session; the file is never written.
import type { ElementView, SessionSummary, StreamEvent } from "../api/index.ts";
import { Conversation, levelNote, priceFor, runTurn, type AgentConfig, type ModelClient } from "../agent/index.ts";
import { renderChain, renderClash } from "../citations/index.ts";
import { isIri, localName, parseOntology, parseTerm, renderTerm, renderTriple, type Ontology } from "../graph/index.ts";
import { reason, type Reasoning } from "../reasoner/index.ts";
import { createEvidence, type Evidence } from "../tools/index.ts";
import { toMarkdown, type TranscriptTurn } from "./markdown.ts";

export interface SessionConfig {
  model: ModelClient;
  modelId: string;
  maxToolCalls: number;
  maxFileBytes: number;
  env: Readonly<Record<string, string | undefined>>;
}

export interface ChatInput {
  message: string;
  level: number;
  showTechnical: boolean;
}

export type LoadResult = { ok: true; session: Session } | { ok: false; error: string; line?: number };

const words = (text: string): Set<string> => new Set(text.toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter(Boolean));

export class Session {
  readonly ontology: Ontology;
  readonly reasoning: Reasoning;
  readonly summary: SessionSummary;
  private readonly evidence: Evidence;
  private readonly config: SessionConfig;
  private readonly agent: AgentConfig;
  private readonly conversation = new Conversation();
  private turns: TranscriptTurn[] = [];
  private lastScope = { level: 3, showTechnical: false };

  constructor(file: string, ontology: Ontology, reasoning: Reasoning, config: SessionConfig) {
    this.ontology = ontology;
    this.reasoning = reasoning;
    this.config = config;
    this.evidence = createEvidence(ontology, reasoning);
    const price = priceFor(config.modelId, config.env);
    this.agent = price ? { maxToolCalls: config.maxToolCalls, model: config.modelId, price } : { maxToolCalls: config.maxToolCalls, model: config.modelId };
    this.summary = {
      file,
      statedTriples: reasoning.stated.size,
      inferredTriples: reasoning.store.size - reasoning.stated.size,
      elements: ontology.elements.size,
      inconsistencies: reasoning.clashes.map((c) => renderClash(ontology, reasoning, reasoning.clashChain(c))),
      ignoredImports: ontology.ignoredImports,
    };
  }

  /** Elements the message names by local name or label; they pass the level filter (FR-14). */
  namedIn(message: string): Set<string> {
    const said = words(message);
    const lower = message.toLowerCase();
    const named = new Set<string>();
    for (const info of this.ontology.elements.values()) {
      const byName = said.has(localName(info.iri).toLowerCase());
      const byLabel = info.labels.some((l) => l.length >= 3 && lower.includes(l.toLowerCase()));
      if (byName || byLabel) named.add(info.iri);
    }
    return named;
  }

  private note(input: ChatInput): string | undefined {
    const changed = input.level !== this.lastScope.level || input.showTechnical !== this.lastScope.showTechnical;
    this.lastScope = { level: input.level, showTechnical: input.showTechnical };
    return changed ? levelNote(input.level, input.showTechnical) : undefined;
  }

  async chat(input: ChatInput, emit: (e: StreamEvent) => void): Promise<void> {
    const turn: TranscriptTurn = { question: input.message };
    const previousScope = this.lastScope;
    const systemNote = this.note(input);
    const scope = { level: input.level, showTechnical: input.showTechnical, named: this.namedIn(input.message) };
    await runTurn({ model: this.config.model, evidence: this.evidence, config: this.agent }, this.conversation, { message: input.message, scope, ...(systemNote ? { systemNote } : {}) }, (e) => {
      if (e.type === "tool_call") (turn.steps ??= []).push({ name: e.name, input: e.input, ...(e.error ? { error: e.error } : {}) });
      if (e.type === "answer") turn.answer = e;
      if (e.type === "error") turn.error = e.message;
      emit(e);
    });
    // A failed turn is rolled back with its level note, so the next turn must send the note again.
    if (turn.error) this.lastScope = previousScope;
    this.turns.push(turn);
  }

  newConversation(): void {
    this.conversation.reset();
    this.turns = [];
    this.lastScope = { level: 3, showTechnical: false };
  }

  transcript(): readonly TranscriptTurn[] {
    return this.turns;
  }

  element(text: string): ElementView | undefined {
    const parsed = parseTerm(text, this.ontology.prefixes);
    if (parsed?.kind !== "iri" || !isIri(parsed.iri)) return undefined;
    const iri = parsed.iri;
    const { store } = this.reasoning;
    const triples = [...store.match(iri), ...store.match(undefined, undefined, iri).filter((t) => t[0] !== iri)];
    if (triples.length === 0) return undefined;
    const view: ElementView = {
      element: renderTerm(store, iri, this.ontology.prefixes),
      triples: triples.map((t) => {
        const triple = renderTriple(store, t, this.ontology.prefixes);
        if (this.reasoning.isStated(t)) return { triple, status: "stated" as const };
        return { triple, status: "inferred" as const, chain: renderChain(this.ontology, this.reasoning, this.reasoning.chain(t)) };
      }),
    };
    const label = this.ontology.elements.get(iri)?.labels[0];
    if (label !== undefined) view.label = label;
    return view;
  }

  exportMarkdown(): string {
    return toMarkdown(this.summary.file, this.turns);
  }
}

/** Loads Turtle text read by the caller (the server reads the file once, read-only). */
export function loadSession(file: string, text: string, config: SessionConfig): LoadResult {
  const bytes = Buffer.byteLength(text, "utf8");
  if (bytes > config.maxFileBytes) {
    return { ok: false, error: `${file} is larger than ${config.maxFileBytes} bytes (${bytes}); raise DOMAIN_EXPERT_MAX_FILE_BYTES to load it.` };
  }
  const parsed = parseOntology(text);
  if (!parsed.ok) return { ok: false, error: `${file}: ${parsed.error.message}`, line: parsed.error.line };
  return { ok: true, session: new Session(file, parsed.ontology, reason(parsed.ontology.store), config) };
}
