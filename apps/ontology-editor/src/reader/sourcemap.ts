// Source map (FR-20): which lines define which IRI. Built from lexer tokens by tracking top-level
// statements; blank nodes and collections belong to the statement that encloses them.
import type { SourceRange } from "../model/index.ts";
import { tokenize, type Token } from "./tokens.ts";

export interface SourceMap {
  ranges: Map<string, SourceRange[]>;
  lineIndex: (line: number) => string | undefined;
}

interface WalkState {
  prefixes: Record<string, string>;
  ranges: Map<string, SourceRange[]>;
  byLine: Map<number, string>;
  depth: number;
  /** Subject IRI of the open statement ("" for a blank-node subject), or undefined between statements. */
  subject: string | undefined;
  startLine: number;
  directive: "dot" | "iri" | undefined;
  pendingPrefix: string | undefined;
}

function resolve(token: Token, prefixes: Record<string, string>): string {
  if (token.type === "IRI") return token.value;
  if (token.type === "prefixed") return (prefixes[token.prefix] ?? "") + token.value;
  return "";
}

function closeStatement(state: WalkState, endLine: number): void {
  const iri = state.subject;
  state.subject = undefined;
  if (!iri) return;
  const list = state.ranges.get(iri) ?? [];
  list.push({ startLine: state.startLine, endLine });
  state.ranges.set(iri, list);
  for (let line = state.startLine; line <= endLine; line++) state.byLine.set(line, iri);
}

function directiveToken(state: WalkState, token: Token): void {
  if (token.type === "prefix") state.pendingPrefix = token.value;
  if (token.type === "IRI" && state.pendingPrefix !== undefined) {
    state.prefixes[state.pendingPrefix] = token.value;
    state.pendingPrefix = undefined;
  }
  const ends = (state.directive === "dot" && token.type === ".") || (state.directive === "iri" && token.type === "IRI");
  if (ends) state.directive = undefined;
}

const DIRECTIVES: Record<string, "dot" | "iri"> = { "@prefix": "dot", "@base": "dot", PREFIX: "iri", BASE: "iri" };

function startToken(state: WalkState, token: Token): void {
  const directive = DIRECTIVES[token.type];
  if (directive) {
    state.directive = directive;
    return;
  }
  state.subject = resolve(token, state.prefixes);
  state.startLine = token.line;
  state.depth = token.type === "[" || token.type === "(" ? 1 : 0;
}

function statementToken(state: WalkState, token: Token): void {
  if (token.type === "[" || token.type === "(") state.depth++;
  else if (token.type === "]" || token.type === ")") state.depth--;
  else if (token.type === "." && state.depth === 0) closeStatement(state, token.line);
}

function step(state: WalkState, token: Token): void {
  if (token.type === "comment") return;
  if (state.directive) directiveToken(state, token);
  else if (state.subject === undefined) startToken(state, token);
  else statementToken(state, token);
}

export function buildSourceMap(text: string): SourceMap {
  const state: WalkState = {
    prefixes: {},
    ranges: new Map(),
    byLine: new Map(),
    depth: 0,
    subject: undefined,
    startLine: 0,
    directive: undefined,
    pendingPrefix: undefined,
  };
  for (const token of tokenize(text) ?? []) step(state, token);
  const byLine = state.byLine;
  return { ranges: state.ranges, lineIndex: (line) => byLine.get(line) };
}
