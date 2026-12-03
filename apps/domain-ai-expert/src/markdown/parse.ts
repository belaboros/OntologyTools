// Markdown text to an mdast syntax tree (CommonMark plus GFM tables), with caller-marked ranges kept as
// slots: each range becomes U+E000, its slot number, U+E001. Markdown gives those private-use characters
// no meaning, so a slot survives wherever it sits (plan 0009, ADR-0005).
import type { Root } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTableFromMarkdown } from "mdast-util-gfm-table";
import { gfmTable } from "micromark-extension-gfm-table";

export interface Range {
  start: number;
  end: number;
}

export const SLOT_OPEN = "";
export const SLOT_CLOSE = "";
const STRAY = /[]/g;

/** Text with each range replaced by a sentinel for slot i (its index in `ranges`; ranges must not overlap). */
export function withSlots(text: string, ranges: readonly Range[]): string {
  const order = ranges.map((r, i) => ({ ...r, i })).sort((a, b) => a.start - b.start);
  let out = "";
  let at = 0;
  for (const r of order) {
    out += text.slice(at, r.start).replace(STRAY, "") + SLOT_OPEN + String(r.i) + SLOT_CLOSE;
    at = r.end;
  }
  return out + text.slice(at).replace(STRAY, "");
}

export function parse(text: string): Root {
  return fromMarkdown(text, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] });
}
