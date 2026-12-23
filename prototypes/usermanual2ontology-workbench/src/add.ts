// "Add a statement": an ontology editor writes something that is not in a manual.
import { DESCRIPTION, area, chosen, cleaned, connectionFields, dialogEnd, field, input, kindField, labelOf, levelField, pickAny, pickThing, propertyFields, readConnection, readFacts, readInverse, readProperty, valueOf } from "./forms.ts";
import { D, model, ui } from "./store.ts";
import { alsoOf, name, type Model } from "./turtle.ts";
import type { Kind, Link, Option, Proposal, TermType } from "./types.ts";

const CHOICES: [string, string, string][] = [
  ["thing", "A concept or an instance", "a collar, or the lift of Maple Court"], ["connection", "A relation between two concepts", "a dog wears a collar"],
  ["word", "A synonym: another word for something", "“pooch” for a dog"], ["property", "A property of something", "the weight of a dog, in kg"],
  ["rule", "A rule or a limit", "a dog may be alone for up to 6 hours"],
];
const group = (id: string, html: string): string => `<div class="grp" data-group="${id}" ${id === "thing" ? "" : "hidden"}>${html}</div>`;

export function addHtml(): string {
  const m = model();
  const cards = CHOICES.map(([value, title, example], i) => `<label class="o"><input type="radio" name="what" value="${value}" ${i ? "" : "checked"}><span><b>${title}</b>${example}</span></label>`).join("");
  return `<form id="addform"><h2>Add a statement</h2><p class="why">It starts as DRAFT, because you wrote it yourself.</p><div class="what" role="radiogroup" aria-label="What do you want to add?">${cards}</div>`
    + group("thing", field("aname", "Name", input("aname")) + kindField("class") + field("adef", "Definition: what is it? One plain sentence", area("adef")) + field("aup", "Is it a kind of something, or an instance of something, that we already have?", pickThing("aup", m, "No, or not sure", "", ["class", "open"])) + field("adesc", "Description (optional)", area("adesc"), DESCRIPTION) + levelField("lthing", 2))
    + group("connection", connectionFields(m) + field("cinv", "How do you say it from the other side? (optional)", input("cinv", "", `placeholder="owns, if the relation is owned by"`)) + field("csay", "The same as one plain sentence", area("csay")) + levelField("lconnection", 2, "Level of this arrow"))
    + group("word", field("wof", "What do we already have?", pickAny("wof", m)) + field("wword", "The other word", input("wword")) + `<p class="why" id="wordinfo" aria-live="polite"></p>`)
    + group("property", propertyFields(m) + levelField("lproperty", 2))
    + group("rule", field("rsay", "The rule as one plain sentence", area("rsay")) + field("rname", "A short name for it", input("rname", "", `placeholder="dog alone limit"`)) + field("rof", "Who or what is it about?", pickThing("rof", m, "Choose a concept")) + field("rin", "Where does it hold? (optional)", pickThing("rin", m, "Everywhere, or not said")) + field("rfacts", "Numbers and limits, one per line (optional)", `<textarea id="rfacts" placeholder="maximum hours = 6"></textarea>`) + levelField("lrule", 2))
    + `${dialogEnd("Add as DRAFT")}</form>`;
}

const idOf = (label: string): string => name(label.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(""));
/** A new id for this name, or a sentence about why there is none. "!" marks the sentence. */
function newId(label: string, m: Model): string {
  const id = idOf(label);
  if (!/[A-Za-z]/.test(label)) return "!Please use letters from a to z in the name.";
  return m.owner.has(id) ? "!The ontology already has an element with this name." : id;
}

function thing(m: Model): Proposal | string {
  const label = cleaned(valueOf("aname")), text = valueOf("adef"), up = valueOf("aup"), id = newId(label, m);
  if (!label || !text) return "Please fill in the name and the definition.";
  if (id.startsWith("!")) return id.slice(1);
  const type = chosen("akind") as TermType;
  return byHand("concept", text, {
    terms: [{ id, label: type === "individual" ? label : label.toLowerCase(), type, altLabels: [], definition: text, description: valueOf("adesc"), facts: [] }],
    links: up ? [{ from: id, kind: "is_a", property: "", label: "is a", to: up }] : [],
  });
}

function connection(m: Model): Proposal | string {
  const link = readConnection(m), text = valueOf("csay");
  if (typeof link === "string") return link;
  if (!text) return "Please write the sentence too.";
  const inverse = link.kind === "relation" ? readInverse(link.property, m) : "", note = m.props.get(link.property)?.note;
  if (inverse.startsWith("!")) return inverse.slice(1);
  if (inverse && m.props.has(link.property) && note?.inverse !== inverse) return `“${link.label}” exists already. Select its arrow in the picture and press Edit to name its other side.`;
  const isNew = inverse && !note;
  return byHand("relation", text, { terms: [], links: [{ ...link, level: Number(valueOf("lconnection")) }], ...(isNew ? { relations: [{ of: link.property, label: link.label, altLabels: [], definition: "", description: "", inverse }] } : {}) });
}

const wordsFor = (id: string, m: Model): string[] => [labelOf(id, m), ...alsoOf(id, m.live, D().items)].map((w) => w.toLowerCase());
/** One word may have two meanings, as "litter" does. That is allowed, but the person should know. */
export function wordInfo(of: string, typed: string): string {
  const m = model(), word = cleaned(typed).toLowerCase();
  const others = word ? [...m.owner.keys(), ...m.props.keys()].filter((id) => id !== of && !m.props.get(id)?.fact && wordsFor(id, m).includes(word)) : [];
  return others.length ? `Note: “${word}” is already a word for ${others.map((id) => `“${labelOf(id, m)}”`).join(" and ")}. It would then have more than one meaning.` : "";
}
export const wordSentence = (word: string, of: string, m: Model): string => `“${word}” is another word for “${labelOf(of, m)}”.`;
export function readWord(m: Model, now?: string): { of: string; word: string } | string {
  const of = valueOf("wof"), word = cleaned(valueOf("wword"));
  if (!of || !word) return "Please choose what we already have and type the other word.";
  if (word.toLowerCase() !== now?.toLowerCase() && wordsFor(of, m).includes(word.toLowerCase())) return `The ontology already has “${word}” for “${labelOf(of, m)}”.`;
  return { of, word };
}
function word(m: Model): Proposal | string {
  const read = readWord(m);
  return typeof read === "string" ? read : byHand("synonym", wordSentence(read.word, read.of, m), { terms: [], links: [], words: [read] });
}

const YES: Record<string, string> = { true: "yes", false: "no" };
export const propertySentence = (x: NonNullable<Option["properties"]>[number], m: Model): string => `“${labelOf(x.of, m)}” has the property “${x.label}”${x.value ? `: ${x.type === "boolean" ? YES[x.value] : x.value}${x.unit && ` ${x.unit}`}` : x.unit && ` in ${x.unit}`}.`;
function property(m: Model): Proposal | string {
  const read = readProperty(m);
  return typeof read === "string" ? read : byHand("property", propertySentence(read, m), { terms: [], links: [], properties: [read] });
}

function rule(m: Model): Proposal | string {
  const text = valueOf("rsay"), label = cleaned(valueOf("rname")), about = valueOf("rof"), where = valueOf("rin"), id = newId(label, m), facts = readFacts(valueOf("rfacts"), m);
  if (!text || !label || !about) return "Please fill in the sentence, the name, and who or what it is about.";
  if (id.startsWith("!")) return id.slice(1);
  if (typeof facts === "string") return facts;
  const link = (property: string, spoken: string, to: string): Link => ({ from: id, kind: "relation", property, label: m.props.get(property)?.label ?? spoken, to });
  return byHand("rule", text, { terms: [{ id, label: label.toLowerCase(), type: "rule", altLabels: [], definition: text, facts }], links: [link("appliesTo", "applies to", about), ...(where ? [link("appliesIn", "applies in", where)] : [])] });
}

const MAKE: Record<string, (m: Model) => Proposal | string> = { thing, connection, word, property, rule };
/** The new statement, or a sentence about what is missing. */
export function readAdded(): Proposal | string {
  const what = chosen("what"), made = MAKE[what](model());
  return typeof made === "string" || what === "word" ? made : { ...made, level: Number(valueOf(`l${what}`)) };
}

const byHand = (kind: Kind, text: string, content: Partial<Option> & Pick<Option, "terms" | "links">): Proposal => ({
  key: `own-${Date.now()}`, stage: kind === "rule" ? "detail" : "frequent", level: 2, kind, question: text, why: `Written by ${ui.user}, so there is no passage in a manual.`, quotes: [], byHand: true,
  options: [{ label: "", effect: "", statement: text, manualTodo: null, ...content }],
});
