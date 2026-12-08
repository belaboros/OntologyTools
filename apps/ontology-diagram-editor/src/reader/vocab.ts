// IRIs of the RDF, RDFS and OWL terms the reader interprets.
const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const RDFS = "http://www.w3.org/2000/01/rdf-schema#";
export const OWL = "http://www.w3.org/2002/07/owl#";

export const V = {
  type: `${RDF}type`,
  first: `${RDF}first`,
  rest: `${RDF}rest`,
  nil: `${RDF}nil`,
  label: `${RDFS}label`,
  subClassOf: `${RDFS}subClassOf`,
  domain: `${RDFS}domain`,
  range: `${RDFS}range`,
  RdfsClass: `${RDFS}Class`,
  Class: `${OWL}Class`,
  Thing: `${OWL}Thing`,
  Ontology: `${OWL}Ontology`,
  NamedIndividual: `${OWL}NamedIndividual`,
  ObjectProperty: `${OWL}ObjectProperty`,
  DatatypeProperty: `${OWL}DatatypeProperty`,
  AnnotationProperty: `${OWL}AnnotationProperty`,
  Restriction: `${OWL}Restriction`,
  onProperty: `${OWL}onProperty`,
  someValuesFrom: `${OWL}someValuesFrom`,
  allValuesFrom: `${OWL}allValuesFrom`,
  hasValue: `${OWL}hasValue`,
  unionOf: `${OWL}unionOf`,
  oneOf: `${OWL}oneOf`,
  equivalentClass: `${OWL}equivalentClass`,
} as const;

/** Types that make an IRI a property (never an individual). */
export const PROPERTY_TYPES: readonly string[] = [
  V.ObjectProperty,
  V.DatatypeProperty,
  V.AnnotationProperty,
  `${OWL}TransitiveProperty`,
  `${OWL}SymmetricProperty`,
  `${OWL}FunctionalProperty`,
  `${OWL}InverseFunctionalProperty`,
  `${OWL}AsymmetricProperty`,
  `${OWL}ReflexiveProperty`,
  `${OWL}IrreflexiveProperty`,
  `${RDF}Property`,
];

/** Types that are OWL/RDF vocabulary, not classes of the ontology. */
export const BUILTIN_TYPES: readonly string[] = [
  ...PROPERTY_TYPES,
  V.Class,
  V.Thing,
  V.Ontology,
  V.NamedIndividual,
  V.Restriction,
  `${OWL}AllDifferent`,
  `${RDFS}Class`,
  `${RDFS}Datatype`,
];
