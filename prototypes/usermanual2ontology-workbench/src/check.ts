// "No quote, no proposal": code, not Claude, decides whether a quote really stands in the manual.
import { normal, rank, within } from "./manual.ts";
import type { Block, Excludable, Extraction, Manual, Proposal, Quote } from "./types.ts";

function findQuote(quote: Quote, blocks: Map<string, Block>): Quote | undefined {
  const text = normal(quote.text);
  if (!text) return undefined;
  if (normal(blocks.get(quote.block)?.plain ?? "").includes(text)) return { block: quote.block, text };
  const manual = quote.block.split(".")[0];
  const other = [...blocks.values()].find((b) => b.id.split(".")[0] === manual && normal(b.plain).includes(text));
  return other && { block: other.id, text };
}

function checkProposal(p: Proposal, blocks: Map<string, Block>, parts: Excludable[], dropped: string[]): Proposal | undefined {
  const quotes: Quote[] = [];
  for (const q of p.quotes) {
    const found = findQuote(q, blocks);
    if (!found) dropped.push(`Quote not found in the manual (${p.key}): "${q.text}"`);
    else if (parts.some((part) => within(found.block, part))) dropped.push(`Quote from an excludable part (${p.key}): "${q.text}"`);
    else quotes.push(found);
  }
  if (!quotes.length) { dropped.push(`Proposal without a valid quote: ${p.key}`); return undefined; }
  if (!p.options.length || (p.kind === "contradiction" && p.options.length < 2)) { dropped.push(`Proposal without enough answers: ${p.key}`); return undefined; }
  return { ...p, level: Math.min(4, Math.max(1, Math.round(p.level))), quotes };
}

const STAGES = ["fundamental", "frequent", "instance", "detail"];

/** Keeps what can be proven from the manuals, and lists the rest. `taken` holds the keys already in use. */
export function check(raw: Extraction, manuals: Manual[], taken: ReadonlySet<string> = new Set()): Extraction & { dropped: string[] } {
  const blocks = new Map(manuals.flatMap((m) => m.blocks.map((b) => [b.id, b] as const)));
  const dropped: string[] = [];
  const excludable = raw.excludable
    .filter((e) => blocks.has(e.from) && blocks.has(e.to) && rank(e.from) <= rank(e.to) && e.from.split(".")[0] === e.to.split(".")[0])
    .sort((a, b) => rank(a.from) - rank(b.from));
  const used = new Set(taken);
  const proposals: Proposal[] = [];
  for (const p of raw.proposals) {
    const ok = checkProposal(p, blocks, excludable, dropped);
    if (!ok) continue;
    let key = ok.key;
    for (let n = 2; used.has(key); n++) key = `${ok.key}-${n}`;
    used.add(key);
    proposals.push({ ...ok, key });
  }
  proposals.sort((a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage));
  return { excludable, proposals, dropped };
}
