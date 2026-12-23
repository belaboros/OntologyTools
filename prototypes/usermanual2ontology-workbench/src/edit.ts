// Changing what the ontology already has. A change stays with the statement that defines the element.
import { propertySentence, readWord, wordSentence } from "./add.ts";
import { DESCRIPTION, area, chosen, cleaned, connectionFields, dialogEnd, factLines, field, input, kindField, labelOf, levelField, linesIn, pickAny, propertyFields, readConnection, readFacts, readInverse, readLevel, readProperty, usersOf, valueOf } from "./forms.ts";
import { speaksOf } from "./select.ts";
import { D, all, change, itemOf, model, say, together } from "./store.ts";
import { alsoOf, linkLevel, linksOf, name, optionOf, propertyLevel, propId, relationLevel, termLevel, type Model } from "./turtle.ts";
import type { Link, Option, Proposal, RelationNote, Term, TermType } from "./types.ts";
import { esc } from "./view.ts";

export type Target = { kind: "term"; id: string } | { kind: "relation"; id: string } | { kind: "link" | "word" | "property"; key: string; at: number };
const proposalOf = (t: Target, m: Model): Proposal => ("key" in t ? all().find((p) => p.key === t.key)! : t.kind === "term" ? m.owner.get(t.id)!.proposal : m.props.get(t.id)!.proposal);
/** DEPRECATED and RETIRED elements are on their way out, REJECTED ones are out. */
export const canEdit = (p: Proposal): boolean => ["EXTRACTED", "DRAFT", "PROPOSED", "APPROVED"].includes(itemOf(p).st);

const mainWords = (words: string[]): string => (words.length ? `<div class="chips"><span class="why">Make this the main word:</span>${words.map((w) => `<button type="button" class="b sm" data-main="${esc(w)}">${esc(w)}</button>`).join("")}</div>` : "");
function usedBy(users: Proposal[]): string {
  if (!users.length) return `<p class="why">No other statement uses it.</p>`;
  return `<details class="used"><summary>Used by ${users.length} other ${users.length === 1 ? "statement" : "statements"}</summary><ul>${users.map((p) => `<li>${esc(say(p) || p.question)}</li>`).join("")}</ul></details>`;
}
/** Taking it out works for approved elements too: like every change, it waits for the reviewer. */
const takeOut = (t: Term): string => `${t.type === "rule" ? "" : `<button type="button" class="b" data-do="merge">Make it a synonym</button>`}<button type="button" class="b danger" data-do="remove">Remove</button>`;
export const stateNote = (p: Proposal): string => (["PROPOSED", "APPROVED"].includes(itemOf(p).st) ? `<p class="why">After a change, the statement is DRAFT again and has to be proposed. ${itemOf(p).st === "APPROVED" ? "The approved version stays until the reviewer has decided." : ""}</p>` : "");

export const noteOf = (id: string, m: Model): RelationNote => m.props.get(id)!.note ?? { of: id, label: m.props.get(id)!.label, altLabels: [], definition: "", description: "", inverse: "" };
const usesTerm = (id: string) => (p: Proposal): boolean => speaksOf(p, { kind: "term", id }, D().items);
const usesRelation = (id: string) => (p: Proposal): boolean => linksOf(p, D().items).some((l) => l.kind === "relation" && propId(l) === id);

function termHtml(id: string, m: Model): string {
  const { term: t, proposal } = m.owner.get(id)!, users = usersOf(usesTerm(id), proposal, m), isRule = t.type === "rule";
  const definition = optionOf(proposal, D().items)!.terms[0] === t && !itemOf(proposal).edited ? itemOf(proposal).say ?? t.definition : t.definition;
  return `<h2>Edit “${esc(t.label)}”</h2><p class="why">:${esc(id)} in the file. This name stays, so nothing that uses it breaks.</p>${stateNote(proposal)}`
    + field("ename", isRule ? "Name" : "Main word", input("ename", t.label)) + mainWords(alsoOf(id, m.live, D().items).filter((w) => w !== t.label))
    + levelField("elevel", termLevel(id, m, D().items)) + field("ewords", "Synonyms, one per line", area("ewords", t.altLabels.join("\n")), foreignWords(id, t.altLabels, m))
    + (isRule ? "" : kindField(t.type)) + field("edef", "Definition: what is it? One plain sentence", area("edef", definition)) + field("edesc", "Description (optional)", area("edesc", t.description), DESCRIPTION)
    + field("efacts", "Numbers and limits, one per line", area("efacts", factLines(t.facts)), "For example: maximum hours = 6") + usedBy(users) + dialogEnd("Save", takeOut(t));
}
/** Synonyms that other statements add. They are changed there. */
function foreignWords(id: string, own: string[], m: Model): string {
  const words = alsoOf(id, m.live, D().items).filter((w) => !own.includes(w) && w !== labelOf(id, m));
  return words.length ? `Other statements add: ${esc(words.join(", "))}` : "";
}
function relationHtml(id: string, m: Model): string {
  const note = noteOf(id, m), { proposal } = m.props.get(id)!, users = usersOf(usesRelation(id), proposal, m);
  return `<h2>Edit the relation “${esc(note.label)}”</h2><p class="why">:${esc(id)} in the file. This name stays, so nothing that uses it breaks.</p>${stateNote(proposal)}`
    + field("ename", "Main word", input("ename", note.label)) + mainWords(alsoOf(id, m.live, D().items).filter((w) => w !== note.label))
    + levelField("elevel", relationLevel(id, m, D().items), "Level of the relation, for every arrow without a level of its own") + field("ewords", "Synonyms, one per line", area("ewords", note.altLabels.join("\n")), foreignWords(id, note.altLabels, m))
    + field("cinv", "How do you say it from the other side? (optional)", input("cinv", note.inverse), "For example: “owns” for “owned by”")
    + field("edef", "Definition (optional)", area("edef", note.definition)) + field("edesc", "Description (optional)", area("edesc", note.description), DESCRIPTION) + usedBy(users) + dialogEnd("Save");
}

/** The level of this one arrow. */
function linkLevelField(l: Link, m: Model): string {
  const items = D().items, boxes = Math.max(termLevel(name(l.from), m, items), termLevel(name(l.to), m, items));
  return levelField("llevel", l.level ?? linkLevel(l, m, items), "Level of this arrow") + `<p class="why">Only this arrow gets the level. It never shows before both its boxes do${boxes > 1 ? `, which is from level ${boxes} on now` : ""}.</p>`;
}
/** "is not a" stays as it is. Its level and its sentence can change. */
const linkFields = (l: Link, m: Model): string => (l.kind === "not_a" ? `<p><b>${esc(labelOf(name(l.from), m))}</b> is not a <b>${esc(labelOf(name(l.to), m))}</b></p>` : connectionFields(m, l));

export function editHtml(t: Target): string {
  const m = model(), p = proposalOf(t, m), o = optionOf(p, D().items)!;
  const body = (): string => {
    if (t.kind === "term") return termHtml(t.id, m);
    if (t.kind === "relation") return relationHtml(t.id, m);
    if (t.kind === "link") return `<h2>Edit this relation between two concepts</h2>${stateNote(p)}${linkFields(o.links[t.at], m)}${linkLevelField(o.links[t.at], m)}${field("csay", "The whole statement as one plain sentence", area("csay", say(p)))}${dialogEnd("Save", o.links[t.at].kind === "relation" ? `<button type="button" class="b" data-relation="${esc(propId(o.links[t.at]))}">Edit “${esc(m.props.get(propId(o.links[t.at]))?.label ?? o.links[t.at].label)}” everywhere</button>` : "")}`;
    if (t.kind === "word") return `<h2>Edit the synonym</h2>${stateNote(p)}${field("wof", "What do we already have?", pickAny("wof", m, o.words![t.at].of))}${field("wword", "The other word", input("wword", o.words![t.at].word))}<p class="why" id="wordinfo" aria-live="polite"></p>${dialogEnd("Save")}`;
    return `<h2>Edit the property</h2>${stateNote(p)}${propertyFields(m, o.properties![t.at])}${levelField("elevel", propertyLevel(o.properties![t.at].id, m, D().items), "Level of this property, wherever it is used")}${dialogEnd("Save")}`;
  };
  return `<form id="editform">${body()}</form>`;
}

// --- Saving -----------------------------------------------------------------------------------------
/** A copy of the statement's content that can be changed. */
export function copyOf(p: Proposal): Option {
  const copy = structuredClone(optionOf(p, D().items)!), { edited, say: reworded } = itemOf(p);
  if (!edited && reworded && copy.terms[0]) copy.terms[0].definition = reworded;
  return copy;
}
export function store(p: Proposal, edited: Option, say?: string): void {
  const { st } = itemOf(p);
  change(p, { edited, ...(say === undefined ? {} : { say }), ...(["PROPOSED", "APPROVED"].includes(st) ? { st: "DRAFT" as const } : {}) });
}
/** Another element with the same main word would make the lists and the picture ambiguous. */
const isTwin = (id: string, label: string, m: Model): boolean => [...m.owner].some(([x, o]) => x !== id && o.term.label.toLowerCase() === label.toLowerCase());

/** A concept with kinds below it cannot become a single thing. */
function kindProblem(id: string, type: TermType, m: Model): string {
  const below = m.live.flatMap((p) => linksOf(p, D().items)).find((l) => l.kind === "is_a" && name(l.to) === id);
  return type === "individual" && below ? `“${labelOf(name(below.from), m)}” is a kind of it, so it cannot be a single thing.` : "";
}
function saveTerm(id: string, m: Model): string {
  const { proposal } = m.owner.get(id)!, copy = copyOf(proposal), t = copy.terms.find((x) => name(x.id) === id)!;
  const label = cleaned(valueOf("ename")), facts = readFacts(valueOf("efacts"), m), type = t.type === "rule" ? "rule" : chosen("akind") as TermType;
  if (!label) return "Please fill in the main word.";
  if (label !== t.label && isTwin(id, label, m)) return `The ontology already has “${label}”.`;
  if (typeof facts === "string") return facts;
  const problem = kindProblem(id, type, m);
  if (problem) return problem;
  const next: Term = { ...t, label, type, facts, altLabels: linesIn(valueOf("ewords")).filter((w) => w !== label), definition: cleaned(valueOf("edef")), description: valueOf("edesc"), level: readLevel("elevel", termLevel(id, m, D().items), t.level) };
  if (!next.definition && t.definition) return "Please write one sentence about what it is.";
  copy.terms[copy.terms.indexOf(t)] = next;
  // Where the statement is the definition itself, both change together.
  store(proposal, copy, say(proposal) === t.definition ? next.definition : undefined);
  return "";
}
/** The statement that keeps the name, the words and the description of a relation. */
export const holderOf = (id: string, m: Model): Proposal => m.live.find((p) => optionOf(p, D().items)!.relations?.some((n) => n.of === id)) ?? m.props.get(id)!.proposal;
function saveRelation(id: string, m: Model): string {
  const label = cleaned(valueOf("ename")), inverse = readInverse(id, m);
  if (!label) return "Please fill in the main word.";
  if (inverse.startsWith("!")) return inverse.slice(1);
  const twin = [...m.props].find(([x, o]) => x !== id && o.label.toLowerCase() === label.toLowerCase());
  if (twin) return `The ontology already has the relation “${label}”.`;
  const holder = holderOf(id, m), copy = copyOf(holder);
  const note: RelationNote = { of: id, label, inverse, altLabels: linesIn(valueOf("ewords")).filter((w) => w !== label), definition: cleaned(valueOf("edef")), description: valueOf("edesc"), level: readLevel("elevel", relationLevel(id, m, D().items), m.props.get(id)!.note?.level) };
  copy.relations = [...(copy.relations ?? []).filter((n) => n.of !== id), note];
  store(holder, copy);
  return "";
}
function saveLink(p: Proposal, at: number, m: Model): string {
  const copy = copyOf(p), was = copy.links[at], link = was.kind === "not_a" ? was : readConnection(m, was), text = valueOf("csay");
  if (typeof link === "string") return link;
  if (!text) return "Please write the sentence too.";
  copy.links[at] = { ...link, level: Number(valueOf("llevel")) };
  store(p, copy, text);
  return "";
}
/** The level of a property is kept where the property was added first. */
function setPropertyLevel(id: string, level: number): void {
  const { proposal, first } = model().attrs.get(id)!, copy = copyOf(proposal);
  copy.properties = copy.properties!.map((x) => (x.id === id && x.of === first.of ? { ...x, level } : x));
  store(proposal, copy);
}
function saveProperty(p: Proposal, at: number, m: Model): string {
  const copy = copyOf(p), was = copy.properties![at], read = readProperty(m, was);
  if (typeof read === "string") return read;
  const before = propertyLevel(was.id, m, D().items), level = Number(valueOf("elevel"));
  copy.properties![at] = { ...read, level: was.level };
  together(() => { store(p, copy, propertySentence(read, m)); if (level !== before) setPropertyLevel(read.id, level); });
  return "";
}
function savePiece(t: Extract<Target, { key: string }>, m: Model): string {
  const p = proposalOf(t, m);
  if (t.kind === "link") return saveLink(p, t.at, m);
  if (t.kind === "property") return saveProperty(p, t.at, m);
  const copy = copyOf(p), read = readWord(m, copy.words![t.at].word);
  if (typeof read === "string") return read;
  copy.words![t.at] = read;
  store(p, copy, wordSentence(read.word, read.of, m));
  return "";
}
/** Saves the open form. Returns a sentence about what is wrong, or nothing. */
export function saveEdit(t: Target): string {
  const m = model();
  if ("key" in t) return savePiece(t, m);
  return t.kind === "term" ? saveTerm(t.id, m) : saveRelation(t.id, m);
}

/** The reviewer or the editor settles whether an open term is a concept or an instance. */
export function settle(p: Proposal, id: string, type: "class" | "individual"): string {
  const m = model(), problem = kindProblem(id, type, m), copy = copyOf(p);
  if (problem) return problem;
  copy.terms.find((t) => name(t.id) === id)!.type = type;
  change(p, { edited: copy });
  return "";
}
export const openTerms = (p: Proposal, m: Model): Term[] => (optionOf(p, D().items)?.terms ?? []).filter((t) => t.type === "open" && m.owner.get(name(t.id))?.proposal === p);
