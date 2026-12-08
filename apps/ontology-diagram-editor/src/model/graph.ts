// Types of the drawable graph read from an ontology (plan 0001, "Graph model").

/** Visibility level of an element: 1 core, 2 basic, 3 detailed, 4 technical (spec 0002 FR-1). */
export type Level = 1 | 2 | 3 | 4;

export type NodeKind = "class" | "individual" | "external";
export type EdgeKind = "subclass" | "property" | "some" | "only" | "type" | "assertion" | "value";

export const EDGE_KINDS: readonly EdgeKind[] = ["subclass", "property", "some", "only", "type", "assertion", "value"];

export interface DiagramNode {
  /** The node's IRI; also its key in the layout. */
  key: string;
  kind: NodeKind;
  label: string;
  iri: string;
  /** Effective visibility level (spec 0002 FR-1). */
  level: Level;
  /**
   * Individuals only: labels of their named types other than owl:NamedIndividual / owl:Thing,
   * sorted (spec 0006 FR-6, the frame's second label line).
   */
  types?: string[];
  /** Classes only: sorted labels of their named superclasses other than owl:Thing (spec 0007 FR-4). */
  superclasses?: string[];
}

/**
 * The text lines of a node (spec 0007 FR-4): an individual's name and `a <types>` (or `individual`),
 * a class's name and `⊑ <superclasses>` (or `class`), an external term's name only.
 */
export function nodeLines(node: Pick<DiagramNode, "kind" | "label" | "types" | "superclasses">): string[] {
  if (node.kind === "external") return [node.label];
  if (node.kind === "individual") return [node.label, node.types?.length ? `a ${node.types.join(", ")}` : "individual"];
  return [node.label, node.superclasses?.length ? `⊑ ${node.superclasses.join(", ")}` : "class"];
}

export interface DiagramEdge {
  /** `<kind> <subject IRI> <predicate IRI> <object IRI>` (see edgeKey). */
  key: string;
  kind: EdgeKind;
  source: string;
  target: string;
  /** The IRI of the property behind the edge (rdfs:subClassOf, rdf:type or the object property). */
  predicate: string;
  label: string;
  /** The IRI whose source lines are highlighted when the edge is selected. */
  definedBy: string;
  /**
   * Lowest level at which the edge may be drawn apart from its ends (spec 0002 FR-4): the defining
   * object property's level for property / some / only / assertion edges whose property has a
   * level value; for value edges max(property level or 1, restrictionLevel) (spec 0004 FR-6).
   * Absent for subclass and type edges.
   */
  level?: Level;
  /** value edges only: the hasValue restriction's own level (spec 0004 FR-2). */
  restrictionLevel?: Level;
}

/** 1-based, inclusive line range in the Turtle source. */
export interface SourceRange {
  startLine: number;
  endLine: number;
}

export interface Literal {
  value: string;
  language?: string;
  datatype?: string;
}

/** One statement about an element that is not drawn: an annotation or a data value. */
export interface Fact {
  predicate: string;
  predicateLabel: string;
  /** Display text of the value: a literal's lexical form or the prefixed name / label of an IRI. */
  value: string;
  language?: string;
  /** Set when the value is an IRI. */
  valueIri?: string;
}

/** A hasValue restriction with a named object property and a named value (spec 0004 FR-1). */
export interface ValueRestriction {
  property: string;
  propertyLabel: string;
  value: string;
  valueLabel: string;
  /** Absent: unmarked, not drawn (spec 0004 FR-3). */
  level?: Level;
}

export interface ElementDetails {
  iri: string;
  labels: Literal[];
  annotations: Fact[];
  dataValues: Fact[];
  /** Restrictions, blank-node class expressions and punned facts, as Turtle text. */
  undrawn: string[];
  /** hasValue restrictions that are edge candidates, sorted by property and value (spec 0004 FR-10). */
  valueRestrictions: ValueRestriction[];
}

export interface OntologyDetails {
  iri?: string;
  labels: Literal[];
  annotations: Fact[];
  /** IRIs of object properties that are not drawn as edges: the domain or range is missing, or is not a named class or a union of them. */
  undrawnProperties: string[];
}

export type TokenClass = "keyword" | "name" | "iri" | "literal" | "punct" | "comment";

/** A piece of one source line; a line's spans concatenate to exactly that line's text. */
export interface HighlightSpan {
  text: string;
  cls?: TokenClass;
}

export interface DiagramGraph {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  ontology: OntologyDetails;
  details: Map<string, ElementDetails>;
  /** Line ranges where each IRI is the subject of a top-level statement. */
  ranges: Map<string, SourceRange[]>;
  /** The IRI defined on a source line, if any. */
  lineIndex: (line: number) => string | undefined;
  /** Syntax-highlight spans per source line. */
  highlight: HighlightSpan[][];
  /** Effective level of every IRI that has a valid level value; absent means level 4 (FR-1). */
  levels: Map<string, Level>;
  /** Class IRI -> the individuals of its closed list (`owl:oneOf`), in the order of the list (spec 0021 FR-9). */
  closedLists: Map<string, string[]>;
}

export interface EdgeKeyParts {
  kind: EdgeKind;
  subject: string;
  predicate: string;
  object: string;
}

export function edgeKey(kind: EdgeKind, subject: string, predicate: string, object: string): string {
  return `${kind} ${subject} ${predicate} ${object}`;
}

export function parseEdgeKey(key: string): EdgeKeyParts | undefined {
  const parts = key.split(" ");
  if (parts.length !== 4) return undefined;
  const [kind, subject, predicate, object] = parts as [string, string, string, string];
  if (!(EDGE_KINDS as readonly string[]).includes(kind)) return undefined;
  return { kind: kind as EdgeKind, subject, predicate, object };
}
