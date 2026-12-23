// Turns proposals and decisions into ontology.owl.ttl. Used by the screen (live) and by the server (the file).
import type { Item, Items, Link, LiveLink, Option, Property, Proposal, RelationNote, Term, ValueType, Word } from "./types.ts";

export const isLive = (item: Item | undefined): boolean => !!item && item.st !== "GONE" && item.st !== "REJECTED";
export function optionOf(p: Proposal, items: Items): Option | undefined {
  const item = items[p.key];
  return item && item.option >= 0 ? item.edited ?? p.options[item.option] : undefined;
}
export const linksOf = (p: Proposal, items: Items): LiveLink[] => (optionOf(p, items)?.links ?? []).map((l, at) => ({ ...l, at, except: items[p.key].except?.[at] })).filter((l) => !items[p.key].off?.includes(l.at));
export const wordsOf = (p: Proposal, items: Items): Word[] => optionOf(p, items)?.words ?? [];
/** Every other word these proposals give to a concept or relation. */
export const alsoOf = (id: string, proposals: Proposal[], items: Items): string[] => [...new Set(proposals.flatMap((p) => [
  ...(optionOf(p, items)?.terms ?? []).filter((t) => name(t.id) === id).flatMap((t) => t.altLabels),
  ...wordsOf(p, items).filter((w) => w.of === id).map((w) => w.word),
  ...(optionOf(p, items)?.relations ?? []).filter((n) => n.of === id).flatMap((n) => n.altLabels),
]))];
const lit = (s: string): string => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\s+/g, " ").trim()}"`;
/** "owned by" becomes ownedBy. */
export const camel = (label: string): string => label.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w[0].toLowerCase() + w.slice(1))).join("");
export const name = (id: string): string => id.replace(/[^A-Za-z0-9_]/g, "") .replace(/^(?=\d)/, "_") || "Unnamed";
const value = (v: string): string => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? v.trim() : lit(v));

export interface Model {
  live: Proposal[];
  /** The proposal that defines a term: the first live one that lists it. */
  owner: Map<string, { proposal: Proposal; term: Term }>;
  /** The proposal that declares a property, and the class pairs it connects. */
  props: Map<string, { proposal: Proposal; label: string; from: Set<string>; to: Set<string>; fact: boolean; note?: RelationNote }>;
  /** The proposal that declares a property with values, and the concepts that have it. */
  attrs: Map<string, { proposal: Proposal; first: Property; of: Set<string> }>;
  /** Relations that are the other side of a relation: their id, and the id of that relation. */
  inverses: Map<string, string>;
}

export const propId = (l: Link): string => { const n = name(l.property || l.label.replace(/ (\w)/g, (_, c: string) => c.toUpperCase())); return n[0].toLowerCase() + n.slice(1); };

function addProps(model: Model, p: Proposal, items: Items): void {
  const typeOf = (id: string) => model.owner.get(name(id))?.term.type ?? "class";
  const get = (id: string, label: string, fact: boolean) => {
    if (!model.props.has(id)) model.props.set(id, { proposal: p, label, from: new Set(), to: new Set(), fact });
    return model.props.get(id)!;
  };
  for (const l of linksOf(p, items)) {
    if (l.kind !== "relation") continue;
    const prop = get(propId(l), l.label, false);
    if (typeOf(l.from) === "class" && typeOf(l.to) === "class") { prop.from.add(name(l.from)); prop.to.add(name(l.to)); }
  }
  for (const t of optionOf(p, items)?.terms ?? []) for (const f of t.facts) get(name(f.name), f.name.replace(/([A-Z])/g, " $1").toLowerCase(), true);
}

export function build(proposals: Proposal[], items: Items): Model {
  const model: Model = { live: proposals.filter((p) => isLive(items[p.key]) && optionOf(p, items)), owner: new Map(), props: new Map(), attrs: new Map(), inverses: new Map() };
  for (const p of model.live) for (const term of optionOf(p, items)!.terms) if (!model.owner.has(name(term.id))) model.owner.set(name(term.id), { proposal: p, term });
  for (const p of model.live) addProps(model, p, items);
  for (const p of model.live) {
    for (const note of optionOf(p, items)!.relations ?? []) {
      const prop = model.props.get(note.of);
      if (!prop || prop.note) continue;
      Object.assign(prop, { note, label: note.label });
      if (note.inverse) model.inverses.set(camel(note.inverse), note.of);
    }
    for (const x of optionOf(p, items)!.properties ?? []) {
      if (!model.attrs.has(x.id)) model.attrs.set(x.id, { proposal: p, first: x, of: new Set() });
      model.attrs.get(x.id)!.of.add(x.of);
    }
  }
  return model;
}

const TYPE = { class: "owl:Class", individual: "owl:NamedIndividual", rule: "owl:NamedIndividual , :Rule", open: "skos:Concept" };
const XSD: Record<ValueType, string> = { string: "xsd:string", decimal: "xsd:decimal", integer: "xsd:integer", boolean: "xsd:boolean", date: "xsd:date" };
const typed = (v: string, type: ValueType): string => (type === "string" ? lit(v) : ["integer", "boolean"].includes(type) ? v : `"${v}"^^${XSD[type]}`);
/** Free text keeps its line breaks. */
const comment = (text: string | undefined): string[] => (text?.trim() ? [`rdfs:comment "${text.trim().replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n")}"@en`] : []);
const parents = (t: Term, links: LiveLink[]): string[] => links.filter((l) => l.kind === "is_a" && !l.except?.length && name(l.from) === name(t.id)).map((l) => `:${name(l.to)}`);
const alts = (t: Term): string[] => (t.altLabels.length ? [`skos:altLabel ${t.altLabels.map((a) => `${lit(a)}@en`).join(" , ")}`] : []);
const facts = (t: Term): string[] => t.facts.map((f) => `:${name(f.name)} ${value(f.value)}`);

function subject(first: string, lines: string[]): string[] {
  const all = [first, ...lines.map((l) => `    ${l}`)];
  return all.map((l, i) => (i === all.length - 1 ? `${l} .` : `${l} ;`));
}

// --- Levels: 1 core, 2 basic, 3 detailed, 4 technical -------------------------------------------------
export const termLevel = (id: string, m: Model, items: Items): number => { const o = m.owner.get(id); return o ? o.term.level ?? items[o.proposal.key].level : 1; };
export const relationLevel = (id: string, m: Model, items: Items): number => { const x = m.props.get(id); return x ? x.note?.level ?? items[x.proposal.key].level : 1; };
export const propertyLevel = (id: string, m: Model, items: Items): number => { const x = m.attrs.get(id); return x ? x.first.level ?? items[x.proposal.key].level : 1; };
/** An arrow shows from its own level on, but never before both its boxes do. */
export const linkLevel = (l: Link, m: Model, items: Items): number => Math.max(termLevel(name(l.from), m, items), termLevel(name(l.to), m, items), l.level ?? (l.kind === "relation" ? relationLevel(propId(l), m, items) : 1));
/** The lowest level at which the picture shows something that this statement says. */
export function statementLevel(p: Proposal, m: Model, items: Items): number {
  const o = optionOf(p, items), of = (id: string): number => (m.props.has(id) ? relationLevel(id, m, items) : termLevel(id, m, items));
  if (!o || !isLive(items[p.key])) return items[p.key].level;
  const mine = o.terms.filter((t) => m.owner.get(name(t.id))?.proposal === p).map((t) => termLevel(name(t.id), m, items));
  const rest = [...linksOf(p, items).map((l) => linkLevel(l, m, items)), ...(o.words ?? []).map((w) => of(w.of)), ...(o.properties ?? []).map((x) => Math.max(of(x.of), propertyLevel(x.id, m, items)))];
  return mine.length + rest.length ? Math.min(...mine, ...rest) : items[p.key].level;
}

function defineTerm(t: Term, links: LiveLink[], item: Item, definition: string): string[] {
  const up = parents(t, links);
  const type = t.type === "class" || t.type === "open" ? TYPE[t.type] : [TYPE[t.type], ...up].join(" , ");
  return subject(`:${name(t.id)} a ${type}`, [
    ...(t.type === "class" && up.length ? [`rdfs:subClassOf ${up.join(" , ")}`] : []), ...(t.type === "open" && up.length ? [`skos:broader ${up.join(" , ")}`] : []),
    `rdfs:label ${lit(t.label)}@en`, ...alts(t), ...(definition ? [`skos:definition ${lit(definition)}@en`] : []), ...comment(t.description), ...facts(t),
    ...(item.st === "DEPRECATED" || item.st === "RETIRED" ? ["owl:deprecated true"] : []),
    `:level ${t.level ?? item.level}`, `:status :${item.st}`,
  ]);
}

const oneOrUnion = (ids: Set<string>): string => { const all = [...ids].map((i) => `:${i}`); return all.length === 1 ? all[0] : `[ a owl:Class ; owl:unionOf ( ${all.join(" ")} ) ]`; };

function declareProps(p: Proposal, model: Model, item: Item): string[][] {
  const state = (level = item.level): string[] => [`:level ${level}`, `:status :${item.st}`];
  const relations = [...model.props].filter(([, x]) => x.proposal === p).map(([id, x]) => subject(`:${id} a ${x.fact ? "owl:AnnotationProperty" : "owl:ObjectProperty"}`, [
    `rdfs:label ${lit(x.label)}@en`, ...(x.note?.altLabels.length ? [`skos:altLabel ${x.note.altLabels.map((a) => `${lit(a)}@en`).join(" , ")}`] : []),
    ...(x.note?.definition ? [`skos:definition ${lit(x.note.definition)}@en`] : []), ...comment(x.note?.description),
    ...(x.from.size ? [`rdfs:domain ${oneOrUnion(x.from)}`, `rdfs:range ${oneOrUnion(x.to)}`] : []), ...(x.note?.inverse ? [`owl:inverseOf :${camel(x.note.inverse)}`] : []), ...state(x.note?.level),
  ]));
  const inverses = [...model.inverses].filter(([id, of]) => model.props.get(of)?.proposal === p && !model.props.has(id))
    .map(([id, of]) => subject(`:${id} a owl:ObjectProperty`, [`rdfs:label ${lit(model.props.get(of)!.note!.inverse)}@en`, ...state(model.props.get(of)!.note!.level)]));
  const attrs = [...model.attrs].filter(([, x]) => x.proposal === p).map(([id, x]) => {
    const classes = new Set([...x.of].filter((of) => model.owner.get(of)?.term.type === "class"));
    const isNote = [...x.of].every((of) => model.props.has(of));
    return subject(`:${id} a ${isNote ? "owl:AnnotationProperty" : "owl:DatatypeProperty"}`, [
      `rdfs:label ${lit(x.first.label)}@en`, ...comment(x.first.description), ...(classes.size === x.of.size ? [`rdfs:domain ${oneOrUnion(classes)}`] : []),
      `rdfs:range ${XSD[x.first.type]}`, ...(x.first.unit ? [`:unit ${lit(x.first.unit)}`] : []), ...state(x.first.level),
    ]);
  });
  return [...relations, ...inverses, ...attrs];
}

const isKnown = (id: string, model: Model): boolean => model.owner.has(id) || model.props.has(id);
/** A value that every member of a concept has is a rule about the concept. Anything else is a plain value. */
function values(p: Proposal, items: Items, model: Model): string[] {
  return (optionOf(p, items)?.properties ?? []).filter((x) => x.value && isKnown(x.of, model)).map((x) => {
    const value = typed(x.value, model.attrs.get(x.id)!.first.type);
    return model.owner.get(x.of)?.term.type === "class" ? `:${x.of} rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :${x.id} ; owl:hasValue ${value} ] .` : `:${x.of} :${x.id} ${value} .`;
  });
}

/** Links that no term definition and no domain/range has said yet. */
function looseLinks(links: LiveLink[], own: Set<string>, model: Model): string[] {
  const typeOf = (id: string) => model.owner.get(name(id))?.term.type ?? "class";
  return links.flatMap((l) => {
    const [a, b] = [name(l.from), name(l.to)];
    if (l.kind === "not_a") return typeOf(a) === "class" ? [`:${a} owl:disjointWith :${b} .`] : [`:${a} a [ owl:complementOf :${b} ] .`];
    if (l.kind === "is_a" && l.except?.length) return [`[ a owl:Class ; owl:intersectionOf ( :${a} ${l.except.map((x) => `[ a owl:Class ; owl:complementOf :${name(x)} ]`).join(" ")} ) ] rdfs:subClassOf :${b} .`];
    if (l.kind === "is_a" && !own.has(a) && typeOf(a) === "open") return [`:${a} skos:broader :${b} .`];
    if (l.kind === "is_a") return own.has(a) ? [] : [typeOf(a) === "class" ? `:${a} rdfs:subClassOf :${b} .` : `:${a} a :${b} .`];
    return typeOf(a) === "class" && typeOf(b) === "class" ? [] : [`:${a} :${propId(l)} :${b} .`];
  });
}

/** The level of one arrow. A triple of the file gets an axiom annotation. Two concepts are only connected
 * by domain and range, so there is no triple to annotate, and rdf:Statement names the arrow without claiming it. */
function arrowLevel(l: LiveLink, model: Model): string[] {
  const [a, b] = [name(l.from), name(l.to)], typeOf = (id: string) => model.owner.get(id)?.term.type ?? "class";
  const level = `:level ${l.level}`, axiom = (property: string): string[] => subject("[] a owl:Axiom", [`owl:annotatedSource :${a}`, `owl:annotatedProperty ${property}`, `owl:annotatedTarget :${b}`, level]);
  if (l.kind === "relation") return typeOf(a) === "class" && typeOf(b) === "class" ? subject("[] a rdf:Statement", [`rdf:subject :${a}`, `rdf:predicate :${propId(l)}`, `rdf:object :${b}`, level]) : axiom(`:${propId(l)}`);
  // These two are written with an anonymous class, which an annotation cannot name.
  if (l.except?.length || (l.kind === "not_a" && typeOf(a) !== "class")) return [`# :${a} ${l.label} :${b} has level ${l.level}`];
  if (l.kind === "not_a") return axiom("owl:disjointWith");
  return axiom(({ class: "rdfs:subClassOf", open: "skos:broader" } as Record<string, string>)[typeOf(a)] ?? "rdf:type");
}

/** The Turtle lines of one proposal, without its heading. */
export function linesOf(p: Proposal, items: Items, model: Model): string[] {
  const item = items[p.key];
  const option = optionOf(p, items);
  if (!option || !isLive(item)) return [];
  const links = linksOf(p, items);
  const mine = option.terms.filter((t) => model.owner.get(name(t.id))?.proposal === p);
  const own = new Set(mine.map((t) => name(t.id)));
  const mainWord = (id: string): string | undefined => model.owner.get(id)?.term.label ?? model.props.get(id)?.label;
  const extra = option.terms.filter((t) => !own.has(name(t.id))).flatMap((t) => [...alts({ ...t, altLabels: t.altLabels.filter((w) => w !== mainWord(name(t.id))) }), ...facts(t)].map((x) => `:${name(t.id)} ${x} .`));
  const blocks = [...mine.map((t, i) => defineTerm(t, links, item, (i === 0 && !item.edited && item.say) || t.definition)), ...declareProps(p, model, item)];
  const words = wordsOf(p, items).filter((w) => isKnown(w.of, model) && w.word !== mainWord(w.of)).map((w) => `:${w.of} skos:altLabel ${lit(w.word)}@en .`);
  const loose = [...extra, ...words, ...values(p, items, model), ...looseLinks(links, own, model)];
  const hasState = blocks.length > 0 && !loose.length;
  if (loose.length) blocks.push(loose);
  if (!blocks.length) blocks.push([`# ${(item.say ?? option.statement).replace(/\s+/g, " ")}`]);
  if (!mine.length && !hasState) blocks.push([`# status ${item.st}`]);
  blocks.push(...links.filter((l) => l.level).map((l) => arrowLevel(l, model)));
  return blocks.flatMap((b, i) => (i ? ["", ...b] : b));
}

const STATES: Record<string, string> = {
  EXTRACTED: "Extracted from a manual by the extraction engine, not decided by an ontology editor yet.", DRAFT: "Added by an ontology editor, not proposed yet.",
  PROPOSED: "Proposed by an ontology editor, waiting for the review of an ontology reviewer.", APPROVED: "Reviewed by an ontology reviewer.",
  REJECTED: "Turned down by an ontology reviewer.", DEPRECATED: "Will be removed soon. Its use in a manual gives a warning.", RETIRED: "Not allowed in manuals any more. Its use gives an error.",
};
export const HEADER = `@prefix : <http://example.org/usermanual2ontology#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix skos: <http://www.w3.org/2004/02/skos/core#> .

<http://example.org/usermanual2ontology> a owl:Ontology ;
    rdfs:label "Ontology built from user manuals"@en .

:level a owl:AnnotationProperty ;
    rdfs:label "Level or learnability"@en ;
    rdfs:range xsd:integer ;
    skos:definition "1 core: a newcomer needs it. 2 basic: needed for first use. 3 detailed: for experts. 4 technical: hidden elements."@en .

:unit a owl:AnnotationProperty ;
    rdfs:label "unit"@en ;
    skos:definition "The unit of the values of a property."@en .

:status a owl:AnnotationProperty ;
    rdfs:label "status"@en ;
    rdfs:range :Status .

:Status a owl:Class ;
    rdfs:label "Status"@en ;
    owl:equivalentClass [ a owl:Class ;
        owl:oneOf ( ${Object.keys(STATES).map((s) => `:${s}`).join(" ")} ) ] ;
    :level 4 .

${Object.entries(STATES).map(([s, d]) => `:${s} a owl:NamedIndividual , :Status ;\n    rdfs:label "${s.toLowerCase()}"@en ;\n    skos:definition "${d}"@en ;\n    :level 4 .`).join("\n\n")}

:Rule a owl:Class ;
    rdfs:label "Rule"@en ;
    skos:definition "A rule or limit that a manual states."@en ;
    :level 4 .
`;

export const heading = (no: number): string => `# Statement ${String(no).padStart(4, "0")}`;
export function toTurtle(proposals: Proposal[], items: Items): string {
  const model = build(proposals, items);
  return `${HEADER}\n${model.live.map((p) => [heading(proposals.indexOf(p) + 1), ...linesOf(p, items, model), ""].join("\n")).join("\n")}`;
}

/** A connection of some proposal, with the proposal that says it. */
export interface Said { proposal: Proposal; link: LiveLink }
export interface Problem { text: string; path: Said[]; exception?: { said: Said; term: string } }

/** How the ontology says, step by step, that `from` is a `to`. Empty when it does not. */
function pathTo(from: string, to: string, isA: Said[]): Said[] {
  const seen = new Set([from]);
  const todo: { at: string; path: Said[] }[] = [{ at: from, path: [] }];
  for (const { at, path } of todo) {
    for (const said of isA) {
      const next = name(said.link.to);
      if (name(said.link.from) !== at || seen.has(next) || said.link.except?.some((x) => seen.has(name(x)))) continue;
      const longer = [...path, said];
      if (next === to) return longer;
      seen.add(next);
      todo.push({ at: next, path: longer });
    }
  }
  return [];
}

/** Problems a person has to know about before proposing or approving. */
export function problemsOf(p: Proposal, items: Items, model: Model): Problem[] {
  const label = (id: string): string => model.owner.get(name(id))?.term.label ?? id;
  const missing = [...new Set(linksOf(p, items).flatMap((l) => [l.from, l.to]).filter((id) => !model.owner.has(name(id))))];
  const orphans = [...wordsOf(p, items).map((w) => ({ of: w.of, text: `“${w.word}” is another word for` })), ...(optionOf(p, items)?.properties ?? []).map((x) => ({ of: x.of, text: `“${x.label}” is a property of` }))].filter((x) => !isKnown(x.of, model));
  const said = model.live.flatMap((proposal) => linksOf(proposal, items).map((link) => ({ proposal, link })));
  const isA = said.filter(({ link }) => link.kind === "is_a");
  const problems: Problem[] = missing.map((id) => ({ text: `“${label(id)}” is used here, but no element in the ontology defines it.`, path: [] }));
  problems.push(...orphans.map((x) => ({ text: `${x.text} :${x.of}, but that is not in the ontology any more.`, path: [] })));
  for (const no of said.filter(({ link }) => link.kind === "not_a")) {
    const [from, to] = [name(no.link.from), name(no.link.to)];
    const path = pathTo(from, to, isA);
    if (!path.length || ![no, ...path].some((x) => x.proposal === p)) continue;
    const last = path[path.length - 1];
    problems.push({
      text: `The ontology says that ${label(from)} is not a ${label(to)}. But it also says: ${path.map(({ link }) => `${label(link.from)} is a ${label(link.to)}`).join(", ")}. Both cannot be true.`,
      path: [no, ...path].filter((x) => x.proposal !== p),
      ...(path.length > 1 ? { exception: { said: last, term: from } } : {}),
    });
  }
  return problems;
}
