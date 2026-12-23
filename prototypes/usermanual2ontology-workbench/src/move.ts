// "Move to a description": the ontology keeps the sentence as free text, and the relation leaves it.
import { area, dialogEnd, field, labelOf, valueOf } from "./forms.ts";
import { canEdit, copyOf, holderOf, noteOf, stateNote, store } from "./edit.ts";
import { D, change, data, itemOf, model, together } from "./store.ts";
import { linksOf, name, optionOf, propId, type Model } from "./turtle.ts";
import type { Link, Option, Proposal } from "./types.ts";
import { esc } from "./view.ts";

const linkAt = (p: Proposal, at: number): Link => optionOf(p, D().items)!.links[at];
const describer = (id: string, m: Model): Proposal => m.owner.get(id)?.proposal ?? holderOf(id, m);

/** Where the sentence can go: other relations between the same two first, then the two themselves, then every other relation. */
function targets(l: Link, m: Model): [string, string[]][] {
  const [from, to, id] = [name(l.from), name(l.to), propId(l)];
  const between = (a: string, b: string): string[] => m.live.flatMap((p) => linksOf(p, D().items)).filter((x) => x.kind === "relation" && name(x.from) === a && name(x.to) === b).map(propId);
  const near = [...new Set([...between(to, from), ...between(from, to)])].filter((x) => x !== id);
  const far = [...m.props].filter(([x, o]) => !o.fact && x !== id && !near.includes(x)).map(([x]) => x).sort((a, b) => labelOf(a, m).localeCompare(labelOf(b, m)));
  const open = (ids: string[]): string[] => ids.filter((x) => (m.owner.has(x) || m.props.has(x)) && canEdit(describer(x, m)));
  const groups: [string, string[]][] = [["Relations between the same two", open(near)], ["Concepts and instances", open([...new Set([from, to])])], ["Other relations", open(far)]];
  return groups.filter(([, ids]) => ids.length);
}

const article = (word: string): string => `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word}`;
function sentence(l: Link, m: Model): string {
  const said = (id: string): string => (m.owner.get(name(id))?.term.type === "class" ? article(labelOf(name(id), m)) : labelOf(name(id), m));
  const text = `${said(l.from)} ${labelOf(propId(l), m)} ${said(l.to)}.`;
  return text[0].toUpperCase() + text.slice(1);
}
/** The passages that speak of this relation, or all of them if none uses its words. */
function sources(p: Proposal, l: Link, m: Model): string {
  const words = labelOf(propId(l), m).toLowerCase().split(" ").filter((w) => w.length > 3);
  const close = p.quotes.filter((q) => words.some((w) => q.text.toLowerCase().includes(w)));
  return (close.length ? close : p.quotes).map((q) => `\n${data.manuals.find((x) => x.no === Number(q.block.split(".")[0]))?.title ?? "Manual"}: “${q.text}”`).join("");
}

export function moveHtml(p: Proposal, at: number): string {
  const m = model(), l = linkAt(p, at), groups = targets(l, m);
  const select = `<select class="inp" id="mto">${groups.map(([title, ids]) => `<optgroup label="${title}">${ids.map((id) => `<option value="${esc(id)}">${esc(labelOf(id, m))}</option>`).join("")}</optgroup>`).join("")}</select>`;
  return `<form id="moveform"><h2>Move to a description</h2><p class="why">“${esc(sentence(l, m))}” stays as free text for people and for the assistant. The relation leaves the ontology.</p>${stateNote(p)}`
    + field("mto", "Add it to the description of", select) + `<p class="why" id="mstate" aria-live="polite"></p>` + field("mtext", "Text", area("mtext", sentence(l, m) + sources(p, l, m))) + `${dialogEnd("Move")}</form>`;
}
/** What happens to the element that gets the text. */
export function moveNote(id: string): string {
  const st = itemOf(describer(id, model())).st;
  return st === "APPROVED" ? "It is approved. Its new description waits for the ontology reviewer." : st === "PROPOSED" ? "Its statement is already proposed. It becomes DRAFT again and has to be proposed again." : "";
}

function describe(id: string, text: string, m: Model): void {
  const p = describer(id, m), copy = copyOf(p), add = (now: string | undefined): string => [now?.trim(), text].filter(Boolean).join("\n");
  const term = copy.terms.find((t) => name(t.id) === id);
  if (term) term.description = add(term.description);
  else { const note = noteOf(id, m); copy.relations = [...(copy.relations ?? []).filter((n) => n.of !== id), { ...note, description: add(note.description) }]; }
  store(p, copy);
}
/** Does the statement still say something without this relation? */
function saysMore(p: Proposal, o: Option, at: number): boolean {
  const off = itemOf(p).off ?? [];
  return !!(o.terms.length || o.words?.length || o.properties?.length) || o.links.some((_, i) => i !== at && !off.includes(i));
}
/** Moves the relation in the open form. Returns a sentence about what is wrong, or nothing. */
export function saveMove(p: Proposal, at: number): string {
  const m = model(), id = valueOf("mto"), text = valueOf("mtext");
  if (!id || !text) return "Please choose where the text goes, and write it.";
  together(() => { describe(id, text, m); removeLink(p, at); });
  return "";
}
/** Takes a relation out of its statement. A statement that says nothing else goes too, unless the reviewer has approved it. */
export function removeLink(p: Proposal, at: number): void {
  const item = itemOf(p), wasApproved = item.st === "APPROVED" || !!item.approvedItem;
  if (!wasApproved && !saysMore(p, optionOf(p, D().items)!, at)) { change(p, { st: "GONE" }); return; }
  change(p, { off: [...new Set([...(item.off ?? []), at])], ...draftAgain(p) });
}
export const draftAgain = (p: Proposal): { st?: "DRAFT" } => (["PROPOSED", "APPROVED"].includes(itemOf(p).st) ? { st: "DRAFT" } : {});
