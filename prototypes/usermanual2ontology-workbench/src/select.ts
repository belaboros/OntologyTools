// The selected element, and where the manuals speak about it. No screen code here.
import { rank, within } from "./manual.ts";
import { alsoOf, linksOf, name, optionOf, propId, type Model } from "./turtle.ts";
import type { Block, Decisions, Excludable, Items, LinkKind, Manual, Proposal } from "./types.ts";

export type Selection = { kind: "term"; id: string } | { kind: "link"; from: string; link: LinkKind; prop: string; to: string };
/** strong: it says what the element is. unsure: the word has more than one meaning. */
export interface Hit { block: string; from: number; to: number; strong: boolean; unsure: boolean }
export interface Found { from: number; to: number; ids: string[] }
export type Finder = (text: string) => Found[];

export const edgeId = (s: Extract<Selection, { kind: "link" }>): string => [s.from, s.link, s.prop, s.to].join("|");
export function edgeOf(id: string): Selection {
  const [from, link, prop, to] = id.split("|");
  return { kind: "link", from, link: link as LinkKind, prop, to };
}

/** The selection, or nothing when a decision has removed the element. */
export function stillThere(s: Selection | null, m: Model, items: Items): Selection | null {
  if (!s) return null;
  if (s.kind === "term") return m.owner.has(s.id) ? s : null;
  return m.live.some((p) => saysLink(p, s, items)) ? s : null;
}

function saysLink(p: Proposal, s: Extract<Selection, { kind: "link" }>, items: Items): boolean {
  return linksOf(p, items).some((l) => l.kind === s.link && name(l.from) === s.from && name(l.to) === s.to && (l.kind !== "relation" || propId(l) === s.prop));
}

/** Does this statement speak about the selection? */
export function speaksOf(p: Proposal, s: Selection, items: Items): boolean {
  if (s.kind === "link") return saysLink(p, s, items);
  const option = optionOf(p, items);
  return !!option && (option.terms.some((t) => name(t.id) === s.id) || linksOf(p, items).some((l) => name(l.from) === s.id || name(l.to) === s.id) || [...(option.words ?? []), ...(option.properties ?? [])].some((x) => x.of === s.id));
}

/** The words people use for an element. "lead (house rules)" is written "lead" in a manual. */
const namesOf = (id: string, m: Model, items: Items): string[] =>
  [m.owner.get(id)!.term.label, ...alsoOf(id, m.live, items)].map((w) => w.replace(/\s*\(.*\)/, "").trim().toLowerCase()).filter(Boolean);
const forms = (word: string): string => {
  const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
  return /[^aeiou]y$/.test(word) ? `${safe.slice(0, -1)}(?:y|ies)` : `${safe}(?:e?s)?`;
};

/** Finds every known word in a text. The longest one wins: "litter box" is not a mention of "litter". */
export function finderOf(m: Model, items: Items): Finder {
  const ids = new Map<string, string[]>();
  for (const [id, o] of m.owner) if (o.term.type !== "rule") for (const w of new Set(namesOf(id, m, items))) ids.set(w, [...(ids.get(w) ?? []), id]);
  const words = [...ids.keys()].sort((a, b) => b.length - a.length);
  if (!words.length) return () => [];
  const any = new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map((w) => `(${forms(w)})`).join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return (text) => [...text.matchAll(any)].map((x) => ({ from: x.index, to: x.index + x[0].length, ids: ids.get(words[x.slice(1).findIndex((g) => g !== undefined)])! }));
}

const straight = (s: string): string => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
interface Corpus { manuals: Manual[]; excludable: Excludable[]; decisions: Decisions }

/** The quoted passages of some statements. A quote that code cannot place marks its whole block. */
function passages(proposals: Proposal[], blocks: Map<string, Block>, isWanted: (text: string) => boolean): Hit[] {
  const hits: Hit[] = [];
  for (const q of proposals.flatMap((p) => p.quotes).filter((x) => isWanted(x.text))) {
    const text = straight(blocks.get(q.block)?.plain ?? ""), at = text.indexOf(straight(q.text));
    if (text) hits.push({ block: q.block, from: Math.max(at, 0), to: at < 0 ? text.length : at + q.text.length, strong: true, unsure: false });
  }
  return hits.filter((h, i) => !hits.some((o, j) => o !== h && o.block === h.block && o.from <= h.from && o.to >= h.to && (o.to - o.from > h.to - h.from || j < i)));
}

function strongHits(s: Selection, m: Model, items: Items, blocks: Map<string, Block>, find: Finder): Hit[] {
  if (s.kind === "link") return passages(m.live.filter((p) => saysLink(p, s, items)), blocks, () => true);
  const { proposal } = m.owner.get(s.id)!;
  const says = (text: string, isSure: boolean): boolean => find(text).some((f) => f.ids.includes(s.id) && (!isSure || f.ids.length === 1));
  if (!proposal.quotes.some((q) => says(q.text, false))) return passages([proposal], blocks, () => true);
  return passages([proposal], blocks, (text) => says(text, proposal.kind === "two_meanings"));
}

function lightHits(s: Selection, b: Block, find: Finder): Hit[] {
  if (s.kind === "term") return find(b.plain).filter((f) => f.ids.includes(s.id)).map((f) => ({ block: b.id, from: f.from, to: f.to, strong: false, unsure: f.ids.length > 1 }));
  return [...b.plain.matchAll(/[^.!?]+[.!?]*/g)].flatMap((x) => {
    const found = find(x[0]), lead = x[0].length - x[0].trimStart().length;
    const has = (id: string): boolean => found.some((f) => f.ids.includes(id));
    return has(s.from) && has(s.to) ? [{ block: b.id, from: x.index + lead, to: x.index + x[0].length, strong: false, unsure: false }] : [];
  });
}

/** Everything the manuals say about the selection, in reading order. Excluded parts are left out. */
export function hitsOf(s: Selection, m: Model, find: Finder, corpus: Corpus): Hit[] {
  const { items, excluded } = corpus.decisions;
  const all = corpus.manuals.flatMap((x) => x.blocks);
  const isOut = (id: string): boolean => corpus.excludable.some((e) => excluded[e.from] === "OUT" && within(id, e));
  const strong = strongHits(s, m, items, new Map(all.map((b) => [b.id, b])), find);
  const light = all.filter((b) => !isOut(b.id)).flatMap((b) => lightHits(s, b, find)).filter((h) => !strong.some((x) => x.block === h.block && x.from < h.to && h.from < x.to));
  return [...strong, ...light].sort((a, b) => rank(a.block) - rank(b.block) || a.from - b.from);
}

/** A table row has " | " between its cells, the screen does not. */
export const onScreen = (b: Block, at: number): number => (b.type === "tr" ? at - 3 * (b.plain.slice(0, at).match(/ \| /g)?.length ?? 0) : at);
