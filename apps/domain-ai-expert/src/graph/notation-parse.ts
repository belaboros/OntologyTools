// Parses the citation notation back into expressions. Unknown prefixes, bare words and labels do not
// parse, so a citation written that way shows as unverified (spec edge case).
import type { Expr, RestrictionOp } from "./expr.ts";
import { literal, RDF_TYPE, STANDARD_PREFIXES } from "./vocab.ts";

type Token = { type: "punct" | "iri" | "literal" | "word" | "fresh"; value: string };

const PUNCT = new Set(["(", ")", "{", "}", ","]);
const isSpace = (c: string): boolean => c === " " || c === "\t" || c === "\n" || c === "\r";
const isWordEnd = (c: string): boolean => isSpace(c) || PUNCT.has(c) || c === '"' || c === "<";

/** End index (exclusive) of the quoted string starting at `start`, or -1. */
function quotedEnd(text: string, start: number): number {
  let i = start + 1;
  while (i < text.length && text[i] !== '"') i += text[i] === "\\" ? 2 : 1;
  return i < text.length ? i + 1 : -1;
}

function scanWord(text: string, start: number): number {
  let i = start;
  while (i < text.length && !isWordEnd(text.charAt(i))) i += 1;
  return i;
}

/** End of a literal's `@lang` or `^^datatype` suffix. */
function suffixEnd(text: string, start: number): number {
  if (text.startsWith("^^<", start)) {
    const close = text.indexOf(">", start);
    return close < 0 ? -1 : close + 1;
  }
  return text[start] === "@" || text.startsWith("^^", start) ? scanWord(text, start) : start;
}

function scanToken(text: string, i: number): [Token, number] | undefined {
  const c = text.charAt(i);
  if (text.startsWith("[]", i)) return [{ type: "word", value: "[]" }, i + 2];
  if (PUNCT.has(c)) return [{ type: "punct", value: c }, i + 1];
  if (c === "<") {
    const close = text.indexOf(">", i);
    return close < 0 ? undefined : [{ type: "iri", value: text.slice(i + 1, close) }, close + 1];
  }
  if (c === '"') {
    const end = quotedEnd(text, i);
    const after = end < 0 ? -1 : suffixEnd(text, end);
    return after < 0 ? undefined : [{ type: "literal", value: text.slice(i, after) }, after];
  }
  const end = scanWord(text, i);
  if (end === i) return undefined;
  const word = text.slice(i, end);
  return word.startsWith("_:") ? [{ type: "fresh", value: word.slice(2) }, end] : [{ type: "word", value: word }, end];
}

function tokenize(text: string): Token[] | undefined {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    if (isSpace(text.charAt(i))) {
      i += 1;
      continue;
    }
    const scanned = scanToken(text, i);
    if (!scanned) return undefined;
    tokens.push(scanned[0]);
    i = scanned[1];
  }
  return tokens;
}

const VALUE_OPS = new Set(["value", "some", "only"]);
const COUNT_OPS = new Set(["exactly", "max", "min"]);
const KEYWORDS = new Set([...VALUE_OPS, ...COUNT_OPS, "or", "and", "not", "inverse"]);

class Parser {
  private pos = 0;
  private readonly tokens: Token[];
  private readonly prefixes: Readonly<Record<string, string>>;

  constructor(tokens: Token[], prefixes: Readonly<Record<string, string>>) {
    this.tokens = tokens;
    this.prefixes = prefixes;
  }

  done(): boolean {
    return this.pos >= this.tokens.length;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private isPunct(value: string): boolean {
    const t = this.peek();
    return t?.type === "punct" && t.value === value;
  }

  private expect(value: string): void {
    if (!this.isPunct(value)) throw new Error(`expected ${value}`);
    this.pos += 1;
  }

  private resolveName(word: string): string {
    if (word === "a") return RDF_TYPE;
    const colon = word.indexOf(":");
    if (colon < 0) throw new Error(`not a name: ${word}`);
    const ns = { ...STANDARD_PREFIXES, ...this.prefixes }[word.slice(0, colon)];
    if (ns === undefined) throw new Error(`unknown prefix in ${word}`);
    return ns + word.slice(colon + 1);
  }

  private literalTerm(raw: string): string {
    const end = raw.lastIndexOf('"');
    const text = JSON.parse(raw.slice(0, end + 1)) as string;
    const suffix = raw.slice(end + 1);
    if (suffix.startsWith("@")) return literal(text, suffix.slice(1));
    if (!suffix.startsWith("^^")) return literal(text);
    const dt = suffix.slice(2);
    return literal(text, dt.startsWith("<") ? dt.slice(1, -1) : this.resolveName(dt));
  }

  term(): Expr {
    const t = this.peek();
    if (!t) throw new Error("unexpected end");
    if (t.type === "punct") return this.group(t.value);
    this.pos += 1;
    if (t.type === "iri") return { kind: "iri", iri: t.value };
    if (t.type === "literal") return { kind: "literal", term: this.literalTerm(t.value) };
    if (t.type === "fresh") return { kind: "fresh", name: t.value };
    if (t.value === "[]") return { kind: "anon" };
    if (KEYWORDS.has(t.value)) throw new Error(`unexpected ${t.value}`);
    return { kind: "iri", iri: this.resolveName(t.value) };
  }

  private group(punct: string): Expr {
    if (punct === "{") return this.oneOf();
    if (punct !== "(") throw new Error(`unexpected ${punct}`);
    this.pos += 1;
    const inner = this.inner();
    this.expect(")");
    return inner;
  }

  private oneOf(): Expr {
    this.expect("{");
    const items: Expr[] = [];
    while (!this.isPunct("}")) {
      items.push(this.term());
      if (this.isPunct(",")) this.pos += 1;
    }
    this.expect("}");
    return { kind: "oneOf", items };
  }

  private keyword(): string | undefined {
    const t = this.peek();
    return t?.type === "word" && KEYWORDS.has(t.value) ? t.value : undefined;
  }

  private inner(): Expr {
    const lead = this.keyword();
    if (lead === "not" || lead === "inverse") return this.unary(lead);
    if (this.isPunct(")")) return { kind: "list", items: [] };
    const first = this.term();
    const op = this.keyword();
    if (op === undefined) return this.list(first);
    if (VALUE_OPS.has(op)) return this.valueRestriction(first, op as RestrictionOp);
    if (COUNT_OPS.has(op)) return this.countRestriction(first, op as RestrictionOp);
    if (op === "or" || op === "and") return this.nary(first, op);
    throw new Error(`unexpected ${op}`);
  }

  private unary(lead: "not" | "inverse"): Expr {
    this.pos += 1;
    const item = this.term();
    return lead === "not" ? { kind: "not", item } : { kind: "inverse", prop: item };
  }

  private list(first: Expr): Expr {
    const items = [first];
    while (!this.isPunct(")") && !this.done()) items.push(this.term());
    return { kind: "list", items };
  }

  private valueRestriction(prop: Expr, op: RestrictionOp): Expr {
    this.pos += 1;
    return { kind: "restriction", op, prop, filler: this.term() };
  }

  private countRestriction(prop: Expr, op: RestrictionOp): Expr {
    this.pos += 1;
    const t = this.peek();
    if (t?.type !== "word" || !/^\d+$/.test(t.value)) throw new Error("expected a number");
    this.pos += 1;
    const n = Number(t.value);
    return this.isPunct(")") ? { kind: "restriction", op, prop, n } : { kind: "restriction", op, prop, n, filler: this.term() };
  }

  private nary(first: Expr, op: "or" | "and"): Expr {
    const items = [first];
    while (this.keyword() === op) {
      this.pos += 1;
      items.push(this.term());
    }
    return { kind: "nary", op, items };
  }
}

function parseAll(text: string, prefixes: Readonly<Record<string, string>>, count: number): Expr[] | undefined {
  const tokens = tokenize(text);
  if (!tokens) return undefined;
  try {
    const parser = new Parser(tokens, prefixes);
    const out: Expr[] = [];
    for (let i = 0; i < count; i += 1) out.push(parser.term());
    return parser.done() ? out : undefined;
  } catch {
    return undefined;
  }
}

/** One term in the notation, or undefined if it does not parse or resolve. */
export function parseTerm(text: string, prefixes: Readonly<Record<string, string>>): Expr | undefined {
  return parseAll(text, prefixes, 1)?.[0];
}

/** `subject predicate object` in the notation, or undefined. */
export function parseTriple(text: string, prefixes: Readonly<Record<string, string>>): [Expr, Expr, Expr] | undefined {
  const parts = parseAll(text, prefixes, 3);
  return parts ? [parts[0]!, parts[1]!, parts[2]!] : undefined;
}
