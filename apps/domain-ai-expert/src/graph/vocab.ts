// IRIs of the vocabularies the app reasons with, and the encoding of terms as strings:
// an IRI is itself, a blank node is `_:<id>`, a literal is `"<json-escaped text>"` plus `@lang` or `^^<datatype IRI>`.
export const RDF_NS = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
export const RDFS_NS = "http://www.w3.org/2000/01/rdf-schema#";
export const OWL_NS = "http://www.w3.org/2002/07/owl#";
export const XSD_NS = "http://www.w3.org/2001/XMLSchema#";
export const SKOS_NS = "http://www.w3.org/2004/02/skos/core#";

export const RDF_TYPE = `${RDF_NS}type`;
export const RDF = { type: RDF_TYPE, first: `${RDF_NS}first`, rest: `${RDF_NS}rest`, nil: `${RDF_NS}nil` } as const;

export const RDFS = {
  subClassOf: `${RDFS_NS}subClassOf`,
  subPropertyOf: `${RDFS_NS}subPropertyOf`,
  domain: `${RDFS_NS}domain`,
  range: `${RDFS_NS}range`,
  label: `${RDFS_NS}label`,
  comment: `${RDFS_NS}comment`,
} as const;

const owl = (name: string): string => `${OWL_NS}${name}`;
export const OWL = {
  Thing: owl("Thing"),
  Nothing: owl("Nothing"),
  Class: owl("Class"),
  Restriction: owl("Restriction"),
  NamedIndividual: owl("NamedIndividual"),
  ObjectProperty: owl("ObjectProperty"),
  DatatypeProperty: owl("DatatypeProperty"),
  AnnotationProperty: owl("AnnotationProperty"),
  Ontology: owl("Ontology"),
  imports: owl("imports"),
  equivalentClass: owl("equivalentClass"),
  equivalentProperty: owl("equivalentProperty"),
  inverseOf: owl("inverseOf"),
  TransitiveProperty: owl("TransitiveProperty"),
  SymmetricProperty: owl("SymmetricProperty"),
  FunctionalProperty: owl("FunctionalProperty"),
  InverseFunctionalProperty: owl("InverseFunctionalProperty"),
  sameAs: owl("sameAs"),
  differentFrom: owl("differentFrom"),
  AllDifferent: owl("AllDifferent"),
  distinctMembers: owl("distinctMembers"),
  members: owl("members"),
  AllDisjointClasses: owl("AllDisjointClasses"),
  disjointWith: owl("disjointWith"),
  onProperty: owl("onProperty"),
  hasValue: owl("hasValue"),
  someValuesFrom: owl("someValuesFrom"),
  allValuesFrom: owl("allValuesFrom"),
  maxCardinality: owl("maxCardinality"),
  minCardinality: owl("minCardinality"),
  cardinality: owl("cardinality"),
  maxQualifiedCardinality: owl("maxQualifiedCardinality"),
  minQualifiedCardinality: owl("minQualifiedCardinality"),
  qualifiedCardinality: owl("qualifiedCardinality"),
  onClass: owl("onClass"),
  unionOf: owl("unionOf"),
  intersectionOf: owl("intersectionOf"),
  complementOf: owl("complementOf"),
  oneOf: owl("oneOf"),
  propertyChainAxiom: owl("propertyChainAxiom"),
} as const;

export const XSD = { string: `${XSD_NS}string`, integer: `${XSD_NS}integer`, nonNegativeInteger: `${XSD_NS}nonNegativeInteger` } as const;
export const SKOS = { definition: `${SKOS_NS}definition` } as const;

/** Prefixes every notation understands, whether or not the file declares them. */
export const STANDARD_PREFIXES: Readonly<Record<string, string>> = {
  rdf: RDF_NS,
  rdfs: RDFS_NS,
  owl: OWL_NS,
  xsd: XSD_NS,
  skos: SKOS_NS,
};

export type Triple = readonly [string, string, string];

export const isBlank = (term: string): boolean => term.startsWith("_:");
export const isLiteral = (term: string): boolean => term.startsWith('"');
export const isIri = (term: string): boolean => !isBlank(term) && !isLiteral(term);

export function tripleKey(t: Triple): string {
  return `${t[0]}\u0000${t[1]}\u0000${t[2]}`;
}

export function literal(text: string, langOrDatatype?: string): string {
  const quoted = JSON.stringify(text);
  if (!langOrDatatype || langOrDatatype === XSD.string) return quoted;
  return langOrDatatype.includes(":") ? `${quoted}^^${langOrDatatype}` : `${quoted}@${langOrDatatype}`;
}

export interface LiteralParts {
  text: string;
  lang?: string;
  datatype?: string;
}

/** Splits an encoded literal into its text, language tag and datatype. */
export function literalParts(term: string): LiteralParts {
  let end = 1;
  while (end < term.length) {
    if (term[end] === "\\") end += 2;
    else if (term[end] === '"') break;
    else end += 1;
  }
  const text = JSON.parse(term.slice(0, end + 1)) as string;
  const rest = term.slice(end + 1);
  if (rest.startsWith("@")) return { text, lang: rest.slice(1) };
  if (rest.startsWith("^^")) return { text, datatype: rest.slice(2) };
  return { text };
}

/** The part of an IRI after its last `#` or `/`. */
export function localName(iri: string): string {
  const cut = Math.max(iri.lastIndexOf("#"), iri.lastIndexOf("/"));
  return cut >= 0 ? iri.slice(cut + 1) : iri;
}
