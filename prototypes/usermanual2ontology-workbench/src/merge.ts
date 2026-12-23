// Takes a concept or an instance out of the ontology: removed, or turned into another word for a second one.
import { canEdit, copyOf, store } from "./edit.ts";
import { dialogEnd, field, labelOf, linkKey } from "./forms.ts";
import { speaksOf } from "./select.ts";
import { D, change, itemOf, model, save, say, together } from "./store.ts";
import { linksOf, name, optionOf, type Model } from "./turtle.ts";
import type { Item, Link, Option, Proposal, Term } from "./types.ts";
import { esc } from "./view.ts";

const wasApproved = (item: Item): boolean => item.st === "APPROVED" || !!item.approvedItem;
const hasTerm = (p: Proposal, id: string): boolean => optionOf(p, D().items)!.terms.some((t) => name(t.id) === id);
const uses = (p: Proposal, id: string): boolean => speaksOf(p, { kind: "term", id }, D().items) || optionOf(p, D().items)!.links.some((l) => [l.from, l.to].some((x) => name(x) === id)) || Object.values(itemOf(p).except ?? {}).flat().some((x) => name(x) === id);

const isNothing = (o: Option | undefined, off: number[] = []): boolean => !!o && !(o.terms.length || o.words?.length || o.properties?.length || o.relations?.length) && o.links.every((_, i) => off.includes(i));
/** All that the approved version said has been taken out. Once that is approved too, the statement leaves the ontology. */
export function isEmptied(p: Proposal): boolean {
  const item = itemOf(p), old = item.approvedItem;
  return !!old && isNothing(optionOf(p, D().items), item.off) && !isNothing(optionOf(p, { [p.key]: old }), old.off);
}
/** Saves what is left. A statement that says nothing any more goes too, unless the reviewer has approved it. */
function keep(p: Proposal, left: Option, to: Pick<Item, "off" | "except">): void {
  const goes = !wasApproved(itemOf(p)) && isNothing(left, to.off);
  store(p, left);
  Object.assign(itemOf(p), to); save();
  if (goes) change(p, { st: "GONE" });
}

// --- Remove -----------------------------------------------------------------------------------------
function statements(ps: Proposal[]): string {
  return `<ul class="uses">${ps.map((p) => `<li>${esc(say(p) || p.question)} <b class="st ${itemOf(p).st}">${itemOf(p).st}</b></li>`).join("")}</ul>`;
}
const waits = (ps: Proposal[]): string => (ps.some((p) => itemOf(p).st === "APPROVED") ? `<p class="why">Approved statements that change become DRAFT again. Their approved version stays until the ontology reviewer has decided.</p>` : "");
export function removeHtml(id: string): string {
  const m = model(), label = esc(labelOf(id, m)), from = m.live.filter((p) => hasTerm(p, id)), others = m.live.filter((p) => !hasTerm(p, id) && uses(p, id));
  return `<h2>Remove “${label}”?</h2><p>It leaves the ontology, together with its arrows in:</p>${statements(from)}${waits(from)}`
    + (others.length ? `<p>These also use “${label}”. They stay as they are and point to something that is missing, until you change them:</p>${statements(others)}` : "")
    + `<div class="acts"><button class="b danger" data-do="delete">Remove</button>${m.owner.get(id)!.term.type === "rule" ? "" : `<button class="b" data-do="merge">Make it a synonym instead</button>`}<button class="b" data-do="close">Cancel</button></div>`;
}
/** Takes an element out of every statement that defines it. */
export function deleteTerm(id: string): void {
  together(() => {
    for (const p of model().live.filter((x) => hasTerm(x, id))) {
      const copy = copyOf(p), { off = [], except } = itemOf(p), gone = (x: { of: string }): boolean => x.of !== id;
      // Arrows are switched off by their number, so the numbers have to stay.
      const cut = copy.links.flatMap((l, i) => (name(l.from) === id || name(l.to) === id ? [i] : []));
      keep(p, { ...copy, terms: copy.terms.filter((t) => name(t.id) !== id), words: copy.words?.filter(gone), properties: copy.properties?.filter(gone) }, { off: [...new Set([...off, ...cut])], except });
    }
  });
}

// --- Make it a synonym ------------------------------------------------------------------------------
/** What it can become a word for. The concept above it is the best guess. */
function targets(id: string, m: Model): [string, string][] {
  const { type } = m.owner.get(id)!.term;
  const fits = (t: Term): boolean => t.type !== "rule" && (t.type === type || t.type === "open" || type === "open");
  return [...m.owner].filter(([x, o]) => x !== id && fits(o.term) && canEdit(o.proposal)).map(([x, o]): [string, string] => [x, o.term.label]).sort((a, b) => a[1].localeCompare(b[1]));
}
function bestTarget(id: string, m: Model): string {
  const label = labelOf(id, m).toLowerCase(), says = [...m.owner].find(([x, o]) => x !== id && o.term.altLabels.some((w) => w.toLowerCase() === label));
  const above = m.live.flatMap((p) => optionOf(p, D().items)!.links).find((l) => l.kind === "is_a" && name(l.from) === id);
  return says?.[0] ?? (above ? name(above.to) : "");
}
/** Texts and limits describe the old concept, so they do not move by themselves. */
function lost(t: Term): string {
  const texts = [t.definition, t.description ?? "", ...t.facts.map((f) => `${f.name} = ${f.value}`)].filter(Boolean);
  return texts.length ? `<p>These texts do not move. Copy what you still need:</p><ul class="uses">${texts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
}
export function mergeHtml(id: string): string {
  const m = model(), label = esc(labelOf(id, m)), used = m.live.filter((p) => uses(p, id)), best = bestTarget(id, m);
  const select = `<select class="inp" id="synof"><option value="">Choose a concept or an instance</option>${targets(id, m).map(([v, l]) => `<option value="${esc(v)}" ${v === best ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  return `<form id="mergeform"><h2>Make “${label}” a synonym</h2><p class="why">“${label}” stops being an element of its own. It becomes another word for the one you choose, and its arrows move there.</p>`
    + field("synof", `“${label}” is another word for`, select) + `<p>These statements change:</p>${statements(used)}${waits(used)}${lost(m.owner.get(id)!.term)}${dialogEnd("Make it a synonym")}</form>`;
}

/** The arrows of one statement after the merge, with the numbers that switch them off or give them exceptions. */
function movedLinks(p: Proposal, id: string, to: string, others: Link[]): Pick<Option, "links"> & Pick<Item, "off" | "except"> {
  const item = itemOf(p), links: Link[] = [], off: number[] = [], except: Record<string, string[]> = {};
  const moved = (x: string): string => (name(x) === id ? to : x);
  const isAbove = (low: string, high: string, seen = new Set<string>()): boolean => low === high || (!seen.has(low) && !!seen.add(low) && others.some((l) => l.kind === "is_a" && name(l.from) === low && isAbove(name(l.to), high, seen)));
  optionOf(p, D().items)!.links.forEach((l, i) => {
    const next = { ...l, from: moved(l.from), to: moved(l.to) }, isMoved = [l.from, l.to].some((x) => name(x) === id);
    // An arrow to itself, a second one that says the same, or a circle of "is a" makes no sense.
    const isUseless = name(next.from) === name(next.to) || others.some((o) => linkKey(o) === linkKey(next)) || (l.kind === "is_a" && isAbove(name(next.to), name(next.from)));
    if (isMoved && isUseless) return;
    const at = links.push(next) - 1, not = [...new Set((item.except?.[i] ?? []).map(moved))].filter((x) => name(x) !== name(next.from));
    if (item.off?.includes(i)) off.push(at);
    else if (isMoved) others.push(next);
    if (not.length) except[at] = not;
  });
  return { links, off, except };
}
function movedWords(copy: Option, id: string, to: string, m: Model): Pick<Option, "terms" | "words" | "properties"> {
  const old = copy.terms.find((t) => name(t.id) === id), main = labelOf(to, m).toLowerCase(), target = copy.terms.find((t) => name(t.id) === to);
  const mine = (old ? [old.label, ...old.altLabels] : []).filter((w) => w.toLowerCase() !== main);
  if (target) target.altLabels = [...new Set([...target.altLabels, ...mine])];
  const words = [...(copy.words ?? []).map((w) => (w.of === id ? { ...w, of: to } : w)), ...(target ? [] : mine.map((word) => ({ of: to, word })))].filter((w) => w.of !== to || w.word.toLowerCase() !== main);
  const has = (x: string): boolean => !!m.attrs.get(x)?.of.has(to);
  return { terms: copy.terms.filter((t) => t !== old), words, properties: copy.properties?.flatMap((x) => (x.of !== id ? [x] : has(x.id) ? [] : [{ ...x, of: to }])) };
}
export function mergeTerm(id: string, to: string): void {
  const m = model(), touches = (l: Link): boolean => [l.from, l.to].some((x) => name(x) === id);
  const others: Link[] = m.live.flatMap((p) => linksOf(p, D().items)).filter((l) => !touches(l));
  together(() => {
    for (const p of m.live.filter((x) => uses(x, id))) {
      const copy = copyOf(p), { links, off, except } = movedLinks(p, id, to, others);
      keep(p, { ...copy, ...movedWords(copy, id, to, m), links }, { off, except });
    }
  });
}
