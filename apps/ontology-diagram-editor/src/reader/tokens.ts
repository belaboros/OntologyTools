// N3 lexer tokens with absolute offsets. The lexer's `line` and `start` (column) of a token are
// reliable, its `end` is not for multi-line literals, so a token ends where the next one starts.
import { Lexer } from "n3";

export interface Token {
  type: string;
  value: string;
  prefix: string;
  line: number;
  /** Absolute offset of the first character. */
  from: number;
}

interface RawToken {
  type: string;
  value?: string;
  prefix?: string;
  line: number;
  start?: number;
}

export function lineOffsets(text: string): number[] {
  const offsets = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") offsets.push(i + 1);
  return offsets;
}

/** Tokens including comments, or undefined when the text cannot be tokenised. */
export function tokenize(text: string): Token[] | undefined {
  let raw: RawToken[];
  try {
    raw = new Lexer({ comments: true }).tokenize(text) as unknown as RawToken[];
  } catch {
    return undefined;
  }
  const offsets = lineOffsets(text);
  return raw
    .filter((t) => t.type !== "eof")
    .map((t) => ({
      type: t.type,
      value: t.value ?? "",
      prefix: t.prefix ?? "",
      line: t.line,
      from: (offsets[t.line - 1] ?? 0) + (t.start ?? 0),
    }));
}
