// Turtle text -> triples and prefixes, or a parse error with its line (FR-22).
import { Parser, type Quad } from "n3";

export interface ParseError {
  line: number;
  message: string;
}

export type ParseResult =
  | { ok: true; quads: Quad[]; prefixes: Record<string, string> }
  | { ok: false; error: ParseError };

interface N3Error extends Error {
  context?: { line?: number };
}

function lineOf(error: N3Error): number {
  if (typeof error.context?.line === "number") return error.context.line;
  const match = /line (\d+)/.exec(error.message);
  return match ? Number(match[1]) : 1;
}

export function parseTurtle(text: string): ParseResult {
  const prefixes: Record<string, string> = {};
  try {
    const parser = new Parser({ format: "text/turtle" });
    const quads = parser.parse(text, null, (prefix, iri) => {
      prefixes[prefix] = typeof iri === "string" ? iri : iri.value;
    });
    return { ok: true, quads, prefixes };
  } catch (thrown) {
    const error = thrown as N3Error;
    return { ok: false, error: { line: lineOf(error), message: error.message } };
  }
}
