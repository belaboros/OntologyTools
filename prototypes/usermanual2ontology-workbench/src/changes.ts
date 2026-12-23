// What differs from the approved ontology, piece by piece: every term and every link.
import { linksOf, name, optionOf, type Model } from "./turtle.ts";
import type { Item, Items, LiveLink, Proposal, Term } from "./types.ts";

export type Change = "same" | "new" | "changed" | "removed";
/** The reviewer has accepted it as it is, so nobody has to decide anything. */
export const isDecided = (item: Item): boolean => ["APPROVED", "DEPRECATED", "RETIRED"].includes(item.st);

export interface Changes { term: (t: Term) => Change; link: (l: LiveLink) => Change; removedLinks: LiveLink[]; removedTerms: Term[] }
const linkId = (l: LiveLink): string => [name(l.from), l.kind, l.label, name(l.to)].join("|");
const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const none = { removedLinks: [], removedTerms: [] };

export function changesOf(p: Proposal, items: Items): Changes {
  const item = items[p.key], old = item.approvedItem;
  if (isDecided(item)) return { term: () => "same", link: () => "same", ...none };
  if (!old) return { term: () => "new", link: () => "new", ...none };
  const oldItems = { ...items, [p.key]: old };
  const [links, oldLinks] = [linksOf(p, items), linksOf(p, oldItems)];
  const [terms, oldTerms] = [optionOf(p, items)?.terms ?? [], optionOf(p, oldItems)?.terms ?? []];
  const termChange = (t: Term): Change => {
    const was = oldTerms.find((o) => name(o.id) === name(t.id));
    if (!was) return "new";
    const reworded = t === terms[0] && item.say !== old.say;
    return reworded || item.level !== old.level || !sameValue(was, t) ? "changed" : "same";
  };
  const linkChange = (l: LiveLink): Change => {
    const was = oldLinks.find((o) => linkId(o) === linkId(l));
    if (!was) return "new";
    const wholeStatement = !terms.length && (item.say !== old.say || item.level !== old.level);
    return wholeStatement || !sameValue([was.except ?? [], was.level ?? 0], [l.except ?? [], l.level ?? 0]) ? "changed" : "same";
  };
  const removedLinks = oldLinks.filter((o) => !links.some((l) => linkId(l) === linkId(o)));
  const removedTerms = oldTerms.filter((o) => !terms.some((t) => name(t.id) === name(o.id)));
  // Taken back but not touched yet: it still waits for a decision, so show all of it.
  const touched = removedLinks.length + removedTerms.length > 0 || terms.some((t) => termChange(t) !== "same") || links.some((l) => linkChange(l) !== "same");
  return touched ? { term: termChange, link: linkChange, removedLinks, removedTerms } : { term: () => "changed", link: () => "changed", ...none };
}

/** What a statement adds to a concept or relation besides connections: words, notes, properties. */
function additions(p: Proposal, id: string, items: Items): string {
  const o = optionOf(p, items), of = (x: { of: string }): boolean => x.of === id;
  const all = [...(o?.words ?? []), ...(o?.relations ?? []), ...(o?.properties ?? [])].filter(of);
  return all.length ? JSON.stringify(all) : "";
}
/** An open proposal adds something to this concept or relation, or changes what it added. */
export const getsMore = (id: string, shown: Proposal[], items: Items): boolean => shown.some((p) => {
  const item = items[p.key];
  if (isDecided(item)) return false;
  return additions(p, id, items) !== (item.approvedItem ? additions(p, id, { ...items, [p.key]: item.approvedItem }) : "");
});

/** A term changes with the proposal that defines it, or when another open proposal adds a word or a fact to it. */
export function changeOfTerm(id: string, shown: Proposal[], items: Items, model: Model): Change {
  const owner = model.owner.get(id);
  if (!owner) return "new";
  const own = changesOf(owner.proposal, items).term(owner.term);
  if (own !== "same") return own;
  const adds = (t: Term): boolean => name(t.id) === id && t.altLabels.length + t.facts.length > 0;
  const more = shown.some((p) => p !== owner.proposal && !isDecided(items[p.key]) && optionOf(p, items)?.terms.some((t) => adds(t) && changesOf(p, items).term(t) !== "same"));
  return more || getsMore(id, shown, items) ? "changed" : "same";
}
