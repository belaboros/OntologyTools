# Modelling guide for /add-statement, /define-term, /define-relation, /change-term, /change-relation and /remove-relation

## Patterns

"Checked" means the reasoner of this repo uses the axiom (`apps/domain-ai-expert/src/reasoner/`), so a statement UAT can depend on it.

| The user says | Usual model | Checked? |
|---------------|-------------|----------|
| "A dashboard is a resource" | `rdfs:subClassOf` | yes |
| "X is another word for Y" | `skos:altLabel` on one class. Use `owl:equivalentClass` only if both terms must exist | altLabel no, equivalentClass yes |
| "A team owns resources" | Object property with `rdfs:domain` and `rdfs:range` | yes, see the traps |
| "Every resource is owned by some team" | `rdfs:subClassOf [ owl:someValuesFrom ]` | only as a stated fact; no unnamed team is invented |
| "Only product teams create resources" | `owl:allValuesFrom`, or a range | yes; refutes only together with disjoint classes |
| "At most one" | `owl:FunctionalProperty` (everywhere), or a max cardinality of 1 (in one class) | yes; refutes only if the two values are known to be different |
| "Exactly one" | `owl:qualifiedCardinality 1` with `owl:onClass` | the "at most one" half only |
| "At least one", "two", "at most three" | Cardinality restriction | as a stated fact only |
| "Nothing is both X and Y" | `owl:disjointWith`, `owl:AllDisjointClasses` | yes |
| "There are exactly these kinds" | Covering: `owl:equivalentClass [ owl:unionOf ( … ) ]`, plus disjointness if they exclude each other | yes |
| "The values are A, B and C" | `owl:oneOf` individuals with `owl:AllDifferent` | yes |
| "Who creates with a service uses it" | `owl:propertyChainAxiom` | yes |
| "If A is part of B and B of C, …" | `owl:TransitiveProperty` | yes |
| "Owned by is the reverse of owns" | `owl:inverseOf` | yes |
| "X is never related to itself", "never both ways" | `owl:IrreflexiveProperty`, `owl:AsymmetricProperty` | no |
| "Not a Y", "both a Y and a Z" inside a definition | `owl:complementOf`, `owl:intersectionOf` | no; prefer disjointness and several `rdfs:subClassOf` |
| "Usually", "should", "may" | No hard axiom: `skos:scopeNote`, or a property without a restriction | no |
| A relation with its own facts (date, role, amount) | A class for the relation (for example `:Membership`) with properties to both sides | yes |

## Choices that make good alternatives

- **Class or individual:** are there many of them, or is it one named thing?
- **Subclass or attribute:** does the kind have its own rules, or is it only a label?
- **Subclass or role:** can it change over time, or can one thing be both at once?
- **Relation or a class for the relation:** does the relation carry its own facts?
- **Global or local rule:** domain, range and functional hold for every use of a property; a restriction holds for one class.
- **Hard or soft:** may there ever be an exception?

## Traps to explain when they matter

- **Open world.** A missing fact is unknown, not false. "Every team has a lead" is not violated by a team without a known lead.
- **Domain and range infer, they do not check.** With the domain `:Team` for `:owns`, anything that owns something becomes a Team.
- **Different names can be the same thing,** and classes overlap unless declared disjoint. Most expected `False` verdicts need disjointness or `AllDifferent`.
- **Two `rdfs:domain` values mean both at once.** For "a team or an engineer" use one `owl:unionOf`.
- **OWL 2 DL:** a transitive property or one with a chain must not be functional, inverse functional, asymmetric or irreflexive, and must not be used in a cardinality restriction.

## What the diagram draws

A correct relation can be invisible in the diagram editor. Tell the user before they pick.

| Model | Arrow |
|-------|-------|
| `rdfs:domain` and `rdfs:range`, both named classes or an `owl:unionOf` of named classes | yes, one per pair. One other value, such as a restriction as a second domain, hides all of them |
| Only a domain, only a range, or only `owl:inverseOf` | no |
| Named class `rdfs:subClassOf` a `some` or `only` restriction with a named class | yes, labelled `<relation> some` or `only`. An annotation on the restriction, such as `:level`, hides it |
| Named class `rdfs:subClassOf` an `owl:hasValue` restriction | only if the restriction itself has a `:level`; labelled `<relation> value` |
| Cardinality restriction, or a restriction inside `owl:equivalentClass` | no |
| A rule that starts from an unnamed class (`[ … ] rdfs:subClassOf :X`) | no |
| A fact between two individuals | yes |

Both ends, and the relation if it has a `:level`, must be at or below the shown level. A term without a `:level` counts as level 4. A frame or grid in the diagram shows its parts by position, without arrows.

"Can" has no OWL construct. Leaving out the "every" rule leaves it open; domain and range still draw the arrow between two classes. From a class to one named thing there is no such arrow, so it needs "every … uses" or a separate relation such as `:canUse` (statement 0004 of the ACME "b" ontology).

## Writing UATs

A UAT file is a YAML list of items. The schema is `apps/domain-ai-expert/src/eval/golden.ts`; real examples are in `data/ontology-acme-analytical-platform-v4.0/UAT/`. No header line names the ontology.

```yaml
# UAT set for statement 0001 (<short title>), in the golden format of apps/domain-ai-expert/eval/golden.yaml.
- id: Q1-who-owns          # a capital letter, digits, then a lowercase slug; unique in the file
  kind: question
  input: Who owns a Resource?
  requiredIris: [":ownedBy", ":Team"]
- id: S1-dashboard-is-resource
  kind: statement
  input: A Dashboard is a Resource.
  expect: { overall: "True", parts: ["True"] }
  reference:
    - claim: [":Dashboard rdfs:subClassOf :Resource"]
  requiredIris: [":Dashboard", ":Resource"]
- id: S2-team-is-resource
  kind: statement
  input: A Team can be a Resource.
  expect: { overall: "False", parts: ["False"] }
  reference:
    - given: ["_:x a :Team"]
      claim: ["_:x a :Resource"]
  requiredIris: [":Team", ":Resource"]
```

- `given` sets up example individuals (`_:x`), `claim` is what is checked. `True`: it follows. `False`: it causes a contradiction. `Unknown`: neither. `overall` is `Partly` when the parts differ.
- A rule on a class can be claimed directly, in parentheses: `":Dashboard rdfs:subClassOf (:ownedBy some :Team)"`. This is how to test a rule that is "only a stated fact" in the table.
- Always give a statement item a `reference`. Without one, the offline run does not check its verdict.
- Offline, a question item only checks that its `requiredIris` exist. Its answer is judged only in the live run against Claude, which costs money: never start it without the user's request.
- Prefer statement items for rules and one question item for the main concept.

## Trying things out

Work in a temporary folder outside the repo. From the repo root, for each copy:

```sh
node apps/domain-ai-expert/src/eval/main.ts --offline --golden <items.yaml> --ontology <copy.ttl>
```

It prints each failing item with the verdict it got, and exits with 1 if an item fails or a file does not parse. `npm ci` must have been run.

- **Does it contradict?** Write the new statement as an item against the unchanged ontology, with example individuals. `False` means a contradiction, `True` means it is already there, `Unknown` means there is room for it. This only works with terms that exist.
- **Does the model contradict itself?** Adding axioms can make a class impossible without any error. For each new class and each class whose axioms changed, try an item with `given: ["_:x a :TheClass"]` and `claim: ["_:x a :TheClass"]`; it must be `True`. For a new relation, do the same with two individuals linked by it.
- **A rule the reasoner does not check** (see the table) needs your own reading. Say so to the user, and never present it as verified.
