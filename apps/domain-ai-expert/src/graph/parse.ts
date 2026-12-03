// Turtle text -> encoded triples in file order, prefixes and ignored imports, or a parse error with its line (FR-2).
import { Parser, type Quad, type Term } from "n3";
import { literal, OWL, type Triple } from "./vocab.ts";

export interface ParseError {
  line: number;
  message: string;
}

export interface ParsedTurtle {
  triples: Triple[];
  prefixes: Record<string, string>;
  ignoredImports: string[];
}

interface N3Error extends Error {
  context?: { line?: number };
}

function lineOf(error: N3Error): number {
  if (typeof error.context?.line === "number") return error.context.line;
  const match = /line (\d+)/.exec(error.message);
  return match ? Number(match[1]) : 1;
}

export function encodeTerm(term: Term): string {
  if (term.termType === "BlankNode") return `_:${term.value}`;
  if (term.termType === "Literal") return literal(term.value, term.language || term.datatype.value);
  return term.value;
}

function toTriple(q: Quad): Triple {
  return [encodeTerm(q.subject), encodeTerm(q.predicate), encodeTerm(q.object)];
}

export function parseTurtleText(text: string): { ok: true; parsed: ParsedTurtle } | { ok: false; error: ParseError } {
  const prefixes: Record<string, string> = {};
  try {
    const parser = new Parser({ format: "text/turtle", blankNodePrefix: "" });
    const quads = parser.parse(text, null, (prefix, iri) => {
      prefixes[prefix] = typeof iri === "string" ? iri : iri.value;
    });
    const triples = quads.map(toTriple);
    const ignoredImports = triples.filter((t) => t[1] === OWL.imports).map((t) => t[2]);
    return { ok: true, parsed: { triples, prefixes, ignoredImports } };
  } catch (thrown) {
    const error = thrown as N3Error;
    return { ok: false, error: { line: lineOf(error), message: error.message } };
  }
}
