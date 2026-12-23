// The fields that adding and editing share, and how their values are read and checked.
import { D, model } from "./store.ts";
import { alsoOf, camel, linksOf, name, propId, relationLevel, type Model } from "./turtle.ts";
import type { Fact, Link, Proposal, Property, TermType, ValueType } from "./types.ts";
import { esc } from "./view.ts";

const RESERVED = new Set(["level", "status", "unit"]);
const element = (id: string): HTMLInputElement => document.getElementById(id) as HTMLInputElement;
export const valueOf = (id: string): string => element(id).value.trim();
export const chosen = (group: string): string => document.querySelector<HTMLInputElement>(`[name=${group}]:checked`)?.value ?? "";
export const cleaned = (word: string): string => word.replace(/\s+/g, " ").trim();
export const linesIn = (text: string): string[] => [...new Set(text.split("\n").map(cleaned).filter(Boolean))];

export const field = (id: string, label: string, control: string, hint = ""): string => `<div><label class="fl" for="${id}">${label}</label>${control}${hint && `<p class="why">${hint}</p>`}</div>`;
export const input = (id: string, value = "", more = ""): string => `<input class="inp" id="${id}" value="${esc(value)}" autocomplete="off" ${more}>`;
export const area = (id: string, value = ""): string => `<textarea id="${id}">${esc(value)}</textarea>`;
const option = (value: string, label: string, now: string): string => `<option value="${esc(value)}" ${value === now ? "selected" : ""}>${esc(label)}</option>`;
export const dialogEnd = (action: string, more = ""): string => `<p class="err" id="aerr" role="alert"></p><div class="acts"><button class="b p">${action}</button><button type="button" class="b" data-do="close">Cancel</button>${more}</div>`;

export const labelOf = (id: string, m: Model): string => m.owner.get(id)?.term.label ?? m.props.get(id)?.label ?? id;
const byLabel = (list: [string, string][]): [string, string][] => list.sort((a, b) => a[1].localeCompare(b[1]));
const things = (m: Model, types: TermType[]): [string, string][] => byLabel([...m.owner].filter(([, o]) => types.includes(o.term.type)).map(([id, o]) => [id, o.term.label]));
const relations = (m: Model): [string, string][] => byLabel([...m.props].filter(([, x]) => !x.fact).map(([id, x]) => [id, x.label]));
export const THINGS: TermType[] = ["class", "individual", "open"];

export const pickThing = (id: string, m: Model, first: string, now = "", types = THINGS): string => `<select class="inp" id="${id}"><option value="">${first}</option>${things(m, types).map(([v, l]) => option(v, l, now)).join("")}</select>`;
export const pickAny = (id: string, m: Model, now = ""): string => `<select class="inp" id="${id}"><option value="">Choose a concept, an instance or a relation</option><optgroup label="Concepts and instances">${things(m, THINGS).map(([v, l]) => option(v, l, now)).join("")}</optgroup><optgroup label="Relations">${relations(m).map(([v, l]) => option(v, l, now)).join("")}</optgroup></select>`;

const KINDS: [TermType, string, string][] = [["class", "A concept", "a kind of thing, such as “lift”"], ["individual", "An instance", "one certain thing, such as the lift of Maple Court"], ["open", "Not sure yet", "decide later, before it is approved"]];
export const kindField = (now: TermType): string => `<fieldset class="kinds"><legend>What is it?</legend>${KINDS.map(([v, a, b]) => `<label class="o"><input type="radio" name="akind" value="${v}" ${v === now ? "checked" : ""}><span><b>${a}</b>${b}</span></label>`).join("")}</fieldset>`;
export const LEVELS = ["", "core", "basic", "detailed", "technical"];
const LEVEL_HELP = ["", "a newcomer needs it", "needed for first use", "details for experts", "hidden, technical"];
export const levelField = (id: string, now: number, label = "Level"): string => field(id, label, `<select class="inp" id="${id}">${[1, 2, 3, 4].map((l) => option(String(l), `${l}: ${LEVELS[l]}, ${LEVEL_HELP[l]}`, String(now))).join("")}</select>`);
/** Only a level that differs from what it was is written down, so nothing looks changed that is not. */
export const readLevel = (id: string, now: number, own: number | undefined): number | undefined => (Number(valueOf(id)) === now ? own : Number(valueOf(id)));
export const DESCRIPTION = "Free text for people and for the assistant: background, reasons, special cases. If it disagrees with the ontology, the ontology wins.";

// --- Relations and connections ----------------------------------------------------------------------
interface Relation { kind: "is_a" | "relation"; property: string; label: string; known: boolean }
/** "ownedBy" and "owned by" are the same relation. A known relation keeps its own name. */
export function relationOf(typed: string, m: Model): Relation | string {
  const label = cleaned(typed.replace(/([a-z0-9])([A-Z])/g, "$1 $2")).toLowerCase();
  if (!label) return "";
  if (/^is an?( kind of)?$/.test(label)) return { kind: "is_a", property: "", label: "is a", known: true };
  const property = camel(label);
  if (!/^[a-z]/.test(property)) return "Please start the relation with a letter from a to z.";
  const known = [...m.props].find(([id, x]) => !x.fact && ([x.label, ...alsoOf(id, m.live, D().items)].some((w) => w.toLowerCase() === label) || id.toLowerCase() === property.toLowerCase()));
  if (known) return { kind: "relation", property: known[0], label: known[1].label, known: true };
  const other = m.inverses.get(property);
  if (other) return `“${label}” is the other side of “${labelOf(other, m)}”. Please use “${labelOf(other, m)}” and swap From and To.`;
  return isTaken(property, m) ? TAKEN : { kind: "relation", property, label, known: false };
}
const TAKEN = "This name is already used for something else. Please choose another one.";
const isTaken = (id: string, m: Model): boolean => RESERVED.has(id) || m.props.has(id) || m.attrs.has(id) || m.inverses.has(id);

export function relationInfo(typed: string): string {
  const r = relationOf(typed, model());
  if (typeof r === "string") return r;
  if (r.kind === "is_a") return "The first one becomes a kind of the second one, or an instance of it.";
  return r.known ? `Uses the existing relation :${r.property}` : `Creates the new relation :${r.property}`;
}
/** The level of a relation that exists already, or 0. */
export function knownLevel(typed: string): number {
  const m = model(), r = relationOf(typed, m);
  return typeof r !== "string" && r.kind === "relation" && r.known ? relationLevel(r.property, m, D().items) : 0;
}
export function connectionFields(m: Model, now?: Link): string {
  const relation = now ? now.kind === "relation" ? m.props.get(propId(now))?.label ?? now.label : { is_a: "is a", not_a: "is not a" }[now.kind] : "";
  return field("cfrom", "From", pickThing("cfrom", m, "Choose a concept", now && name(now.from)))
    + field("crel", "Relation: choose one or type a new one", `${input("crel", relation, `list="crels"`)}<datalist id="crels"><option value="is a">${relations(m).map(([, l]) => `<option value="${esc(l)}">`).join("")}</datalist><p class="why" id="crelinfo" aria-live="polite"></p>`)
    + field("cto", "To", pickThing("cto", m, "Choose a concept", now && name(now.to)));
}

export const linkKey = (l: Link): string => [name(l.from), l.kind, l.kind === "relation" ? propId(l).toLowerCase() : "", name(l.to)].join("|");
/** The connection in the form, or a sentence about what is missing. `now` is the one that is being edited. */
export function readConnection(m: Model, now?: Link): Link | string {
  const [from, to] = [valueOf("cfrom"), valueOf("cto")], relation = relationOf(valueOf("crel"), m);
  if (!from || !to || relation === "") return "Please fill in From, Relation and To.";
  if (typeof relation === "string") return relation;
  const link: Link = { from, to, kind: relation.kind, property: relation.property, label: relation.label };
  const target = m.owner.get(to)!.term;
  if (link.kind === "is_a" && from === to) return "A concept cannot be a kind of itself.";
  if (link.kind === "is_a" && target.type === "individual") return `“${target.label}” is a single thing, so nothing can be a kind of it.`;
  const twin = now && linkKey(now) === linkKey(link) ? undefined : m.live.find((p) => linksOf(p, D().items).some((l) => linkKey(l) === linkKey(link)));
  return twin ? `The ontology already has this relation: “${twin.question}”` : link;
}

/** The name of the other side, or a sentence that starts with "!" about what is wrong with it. */
export function readInverse(of: string, m: Model): string {
  const label = cleaned(valueOf("cinv")).toLowerCase(), id = camel(label);
  if (!label) return "";
  if (!/^[a-z]/.test(id)) return "!Please start the other side with a letter from a to z.";
  if (id === of) return "!The other side needs another name.";
  const now = m.inverses.get(id);
  return now === of || (now === undefined && (!isTaken(id, m) || (m.props.has(id) && !m.props.get(id)!.fact))) ? label : `!${TAKEN}`;
}

// --- Properties with values -------------------------------------------------------------------------
const TYPES: [ValueType, string][] = [["decimal", "Number"], ["integer", "Whole number"], ["string", "Text"], ["boolean", "Yes or no"], ["date", "Date"]];
export const propertyFields = (m: Model, now?: Property): string => field("pof", "What has this property?", pickAny("pof", m, now?.of))
  + field("pname", "Name of the property", input("pname", now?.label, `placeholder="weight"`))
  + `<div class="two">${field("ptype", "Its value is a", `<select class="inp" id="ptype">${TYPES.map(([v, l]) => option(v, l, now?.type ?? "decimal")).join("")}</select>`)}${field("punit", "Unit (optional)", input("punit", now?.unit, `placeholder="kg"`))}</div>`
  + field("pvalue", "Value (optional)", input("pvalue", now?.value), "Leave it empty if the value differs, as the weight of dogs does. A value for a concept holds for all of them, for example “4” legs.")
  + field("pdesc", "Description (optional)", area("pdesc", now?.description));

const CHECK: Record<ValueType, [RegExp, string]> = { string: [/./, ""], decimal: [/^-?\d+(\.\d+)?$/, "a number, such as 2.5"], integer: [/^-?\d+$/, "a whole number, such as 4"], boolean: [/^(true|false)$/, "yes or no"], date: [/^\d{4}-\d\d-\d\d$/, "a date, such as 2026-12-31"] };
/** Why this property does not fit the ones that exist with the same name, or nothing. */
function propertyClash(x: Pick<Property, "of" | "id" | "label" | "type">, m: Model, now?: Property): string {
  const attr = m.attrs.get(x.id);
  if (!attr) return isTaken(x.id, m) ? TAKEN : "";
  const others = [...attr.of].filter((of) => of !== now?.of || now.id !== x.id);
  if (!others.length) return "";
  if (others.includes(x.of)) return `“${labelOf(x.of, m)}” already has the property “${x.label}”.`;
  if (attr.first.type !== x.type) return `The property “${x.label}” exists already, and its value is a ${TYPES.find(([t]) => t === attr.first.type)![1].toLowerCase()}. Please use the same, or another name.`;
  return m.props.has(others[0]) === m.props.has(x.of) ? "" : "One property cannot belong to both a concept and a relation. Please use another name.";
}
const YES_NO: Record<string, string> = { yes: "true", no: "false" };
const plainValue = (raw: string, type: ValueType): string => (type === "boolean" ? YES_NO[raw.toLowerCase()] ?? raw.toLowerCase() : type === "decimal" ? raw.replace(",", ".") : raw);
export function readProperty(m: Model, now?: Property): Property | string {
  const label = cleaned(valueOf("pname")).toLowerCase(), of = valueOf("pof"), type = valueOf("ptype") as ValueType, id = now && now.label === label ? now.id : camel(label);
  if (!of || !label) return "Please choose what has the property, and give it a name.";
  if (!/^[a-z]/.test(id)) return "Please start the name with a letter from a to z.";
  const clash = propertyClash({ of, id, label, type }, m, now), value = plainValue(valueOf("pvalue"), type);
  if (clash) return clash;
  if (value && !CHECK[type][0].test(value)) return `The value has to be ${CHECK[type][1]}.`;
  if (!value && m.props.has(of)) return "A property of a relation needs a value. If the value differs from case to case, add a concept instead, for example “ownership”.";
  return { of, id, label, type, unit: cleaned(valueOf("punit")), value, description: valueOf("pdesc") };
}

// --- Numbers and limits, one per line ---------------------------------------------------------------
const spoken = (id: string): string => { const words = id.replace(/([A-Z])/g, " $1").toLowerCase(); return camel(words) === id ? words : id; };
export const factLines = (facts: Fact[]): string => facts.map((f) => `${spoken(f.name)} = ${f.value}`).join("\n");
export function readFacts(text: string, m: Model): Fact[] | string {
  const facts: Fact[] = [];
  for (const line of linesIn(text)) {
    const [, label, value] = /^(.+?)\s*=\s*(.+)$/.exec(line) ?? [];
    const id = camel(label ?? "");
    if (!value || !/^[a-z]/.test(id)) return `Please write “${line}” like this: maximum hours = 6`;
    if (RESERVED.has(id) || m.attrs.has(id) || m.inverses.has(id) || (m.props.has(id) && !m.props.get(id)!.fact)) return `“${label}” is already used for something else. Please choose another name.`;
    facts.push({ name: id, value });
  }
  return facts;
}

/** Statements that use an element, besides the one that defines it. */
export const usersOf = (uses: (p: Proposal) => boolean, owner: Proposal, m: Model): Proposal[] => m.live.filter((p) => p !== owner && uses(p));
