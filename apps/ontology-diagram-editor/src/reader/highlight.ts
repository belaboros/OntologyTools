// Syntax highlighting from the same lexer tokens the source map uses (plan: no extra library).
import type { HighlightSpan, TokenClass } from "../model/index.ts";
import { lineOffsets, tokenize, type Token } from "./tokens.ts";

export type { HighlightSpan, TokenClass };

const CLASS_OF: Record<string, TokenClass> = {
  "@prefix": "keyword",
  "@base": "keyword",
  PREFIX: "keyword",
  BASE: "keyword",
  abbreviation: "keyword",
  prefix: "name",
  prefixed: "name",
  IRI: "iri",
  literal: "literal",
  langcode: "literal",
  type: "literal",
  comment: "comment",
};

function classOf(token: Token): TokenClass {
  return CLASS_OF[token.type] ?? "punct";
}

interface Piece {
  from: number;
  to: number;
  cls?: TokenClass;
}

/** Token pieces with plain gaps between them, covering the whole text. */
function pieces(text: string, tokens: Token[]): Piece[] {
  const out: Piece[] = [];
  let cursor = 0;
  tokens.forEach((token, i) => {
    const nextFrom = tokens[i + 1]?.from ?? text.length;
    const raw = text.slice(token.from, nextFrom);
    const to = token.from + raw.trimEnd().length;
    if (token.from > cursor) out.push({ from: cursor, to: token.from });
    const end = token.type === "comment" ? Math.min(to, endOfLine(text, token.from)) : to;
    out.push({ from: token.from, to: end, cls: classOf(token) });
    cursor = end;
  });
  if (cursor < text.length) out.push({ from: cursor, to: text.length });
  return out;
}

function endOfLine(text: string, from: number): number {
  const nl = text.indexOf("\n", from);
  return nl === -1 ? text.length : nl;
}

function splitByLine(text: string, list: Piece[]): HighlightSpan[][] {
  const offsets = lineOffsets(text);
  const lines: HighlightSpan[][] = offsets.map(() => []);
  let line = 0;
  for (const piece of list) {
    let from = piece.from;
    while (from < piece.to) {
      while (line + 1 < offsets.length && offsets[line + 1]! <= from) line++;
      const lineEnd = line + 1 < offsets.length ? offsets[line + 1]! - 1 : text.length;
      const to = Math.min(piece.to, lineEnd);
      if (to > from) lines[line]!.push(piece.cls ? { text: text.slice(from, to), cls: piece.cls } : { text: text.slice(from, to) });
      from = to === lineEnd ? lineEnd + 1 : to;
    }
  }
  return lines;
}

function plainLines(text: string): HighlightSpan[][] {
  return text.split("\n").map((line) => (line ? [{ text: line }] : []));
}

/** Highlight spans per line; each line's spans concatenate to exactly that line's text. */
export function highlight(text: string): HighlightSpan[][] {
  const tokens = tokenize(text);
  return tokens ? splitByLine(text, pieces(text, tokens)) : plainLines(text);
}
