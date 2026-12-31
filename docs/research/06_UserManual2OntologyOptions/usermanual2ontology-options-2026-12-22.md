# UserManual2Ontology: adopt a candidate or build on OntologyTools

- **Date:** 2026-12-22
- **Informs:** the UserManual2Ontology initiative (an application that builds an ontology from legacy user manuals, reviews the changes, and checks the manuals against the ontology)
- **Requirements used:** three modes (build, review, check manuals), a synchronized side-by-side view, a lifecycle and target level per element, and Claude as the model

## Recommendation

**Build UserManual2Ontology as a new application in OntologyTools, and borrow proven ideas from two outside projects.** None of the candidates examined covers all three modes, and none was found to combine the manual, the plain-text proposal, the graph and the Turtle diff in one synchronized view.

- **Why not adopt a platform product.** Databricks, Microsoft, NVIDIA and Helix start from tables and business data. Manuals are at most supporting material there.
- **Why not adopt the closest match.** [VerbaOnto](https://github.com/Maithikimngan/ontology) has the right review idea, but it has no class hierarchy, axioms or consistency checks. Its interface and documentation are in Vietnamese, and the repository dates from 30 November 2026.
- **Why OntologyTools.** It already keeps full OWL with levels and statuses, checks contradictions with a reasoner, draws the graph and uses Claude. The missing part is the one that decides success: reading manuals and the guided review screen.

This would change if the ontology must live inside Databricks or Fabric. Then OntologyTools would still author it, and the platform would receive an export.

The candidates were judged from their documentation, repositories and papers. None was installed or tried on a manual.

## Fit against the requirements

| Candidate | Proposes concepts from manuals | Accept or reject each proposal | Shows the source text | Keeps OWL rules | Checks manuals against the ontology (mode 3) | Works with Claude |
| --- | --- | --- | --- | --- | --- | --- |
| **OntologyTools today** | No | In chat, one statement at a time | No | Yes | No | Yes |
| [VerbaOnto](https://arxiv.org/pdf/2612.09365) | Yes | Yes | Quote on each card | No | Partly: flags contradictions, no report per manual | Yes |
| [kimtoma/ontology](https://github.com/kimtoma/ontology) | Yes, together with tables | Yes, for matches, relations and synonyms | Quotes | Not found | Partly: single claims are supported, contradicted or not found | Yes |
| [OntoSphere](https://github.com/boricles/ontosphere) | Yes, PDF | Not stated; edited after generation | Provenance in a side panel | Partly | No | Yes |
| [ontology-anything](https://github.com/gogoymh/ontology-anything) | Yes, but mostly facts | No, it has no review screen | In the output data | Reads OWL as its schema | No | Through other gateways; its default method is fixed to Gemini |
| [Helix Foundry](https://github.com/HelixDB/helix-foundry) | Partly, alongside tables | Only facts; types change as a whole version | Quotes for facts | No OWL found | No, conflicts in values only | Yes |
| [Microsoft Fabric IQ](https://github.com/MicrosoftDocs/fabric-docs/blob/main/docs/iq/ontology/overview.md) | Files only as chat context | Whole draft, adjusted by chat | No | No, restrictions are lost | No | No, Azure OpenAI |
| [Databricks Unity Ontology](https://www.databricks.com/blog/introducing-ontology-manager-control-plane-your-enterprise-ontology) | Drafts text Pages from files | Drafts are reviewed, edited and published | Not stated | No, OWL is planned | No | Not stated |
| [NVIDIA Auto Ontology](https://github.com/NVIDIA/auto-ontology) | No, planned | Experts certify terms | No | No | No | Through OpenAI-compatible endpoints |
| [Colrows](https://colrows.com/docs/saas/index.html) | Partly: terms and metrics | Yes, for terms and metrics | Not stated for proposals | Not stated | No, definition conflicts only | Not stated |

## What each candidate offers today

### Closest to the use case

- **[VerbaOnto](https://arxiv.org/pdf/2612.09365)** (open source, MIT). Claude proposes elements from documents, and code rejects any proposal whose quote is not in the source. A contradicted element cannot be approved without a written reason. When a manual changes, only the affected elements reopen. Reviewers cannot add, merge or reconnect elements. The author tested it only on synthetic documents with simulated reviewers.
- **[kimtoma/ontology](https://github.com/kimtoma/ontology)** (open source, MIT). It has a review page, a guide for non-engineers, publish approval and a claim check. It is built around matching documents to database tables, and it is a one-developer project with 6 GitHub stars.
- **[OntoSphere](https://github.com/boricles/ontosphere)** (open source, Apache 2.0). It turns a PDF into an editable graph with Turtle import and export and version comparison. The last code change was in May 2026.

### The candidates on the original list

- **[Helix Foundry](https://docs.helix-db.com/foundry/ontologies/review.md)** (open source, Apache 2.0, also hosted). It is active and polished. In its [data model](https://github.com/HelixDB/helix-foundry/blob/main/backend/ontology/ontology.go), an entity is backed by a synced table, which does not suit conceptual knowledge from manuals. A search of its code found no Turtle, OWL classes or synonyms.
- **[ontology-anything](https://github.com/gogoymh/ontology-anything)** (open source, Apache 2.0, first published 6 December 2026). It is an extraction engine, useful for reading many file formats. It has no user interface.
- **Databricks Unity Ontology**, renamed from Genie Ontology on 16 December 2026. Ontology Manager is generally available. Importing or exporting OWL is [“not yet”](https://www.databricks.com/blog/introducing-ontology-manager-control-plane-your-enterprise-ontology) possible there, and drawing relationships between concepts is future work. The [launch post](https://www.databricks.com/blog/introducing-unity-ontology-open-governed-context-layer-enterprise-ai) reads as if RDF and OWL already work, so the two posts disagree.
- **[Microsoft Fabric IQ ontology](https://github.com/MicrosoftDocs/fabric-docs/blob/main/docs/iq/ontology/how-to-import-export.md)** is still in preview. It imports and exports Turtle, but keeps one parent per class and drops OWL restrictions. The current ACME ontology uses 48 restrictions, so an import would lose much of its meaning.
- **[NVIDIA Auto Ontology](https://github.com/NVIDIA/auto-ontology)** (open source, Apache 2.0) builds terms from database schemas for text-to-SQL. Unstructured data is announced, not available.

### Also checked

- **[Colrows](https://colrows.com/docs/saas/review-curation.html)** is a commercial product with approve, edit and reject for terms and metrics, and a queue for conflicting definitions. Prices are only given on request.

## What OntologyTools already has, and what is missing

| Need | Already there | Missing |
| --- | --- | --- |
| Manual with highlighted statement | Nothing | A manual reader and the link from each fact to its passage |
| Proposal in plain language | The chat skills propose alternatives, check conflicts and ask for approval | The same steps in a screen, for many proposals at once |
| Change as a graph | The diagram editor draws the ontology by level | Marking what is new, changed or removed |
| Diff in `ontology.owl.ttl` | The editor shows the file read-only | A diff view, and writing accepted changes to the file |
| Target level 1 to 4 | Every element can carry a level | A control to change it during review |
| Lifecycle | DRAFT, CONFIRMED, EXCLUDED, FROM\_SOURCE\_ONTOLOGY | PROPOSED, APPROVED, REJECTED and RETIRED, with a mapping from the old values |
| Contradictions | A reasoner that explains its conclusions, for a subset of OWL | Comparing a manual’s sentences with the ontology |
| Skipping code and technical detail | Nothing | A classifier, with the skipped parts kept visible |
| Claude | Used by the domain AI expert | Prompts for extraction and review |

Applications here may not import from each other. The reasoner and the diagram would first move into shared libraries, which is a structural change to approve in the plan.

The current ACME ontology is a good test case. It already describes platform services, environments, teams, promotions and approvals, and has 30 acceptance test files.

## Ideas to borrow for the mocks

1. **No quote, no proposal.** Code checks that each proposal’s quote really is in the manual. This stops invented sources, but not wrong meanings, so a person still decides.
2. **A contradiction needs a decision.** Show both passages side by side, and ask for a short reason before approval.
3. **Reopen only what changed.** When a manual is updated, only facts whose passage changed return to review.
4. **Find contradictions in two steps.** First collect likely conflicting pairs, then check each pair in its context. [CLASH](https://arxiv.org/pdf/2611.36774) reached F1 scores of 0.84 to 0.92 this way on policy documents, against at most 0.34 for simpler methods. Its test contradictions were mostly inserted by the authors.
5. **Treat mode 3 results as suggestions.** In [one study](https://arxiv.org/pdf/2610.37809) of AI answers over knowledge graphs, flags from a curated ontology were only slightly more precise than random flags. The task differs, but the warning applies.

No tested evidence was found that people without ontology knowledge can review such proposals well. The mocks and prototypes have to answer that, so they should be tried with a real platform engineer early.

## Open questions

- [ ] May real manuals be sent to Claude, and through which service? Until this is settled, the prototypes can use public documentation.
- [ ] Which formats do the manuals have: Confluence, PDF, Word, Markdown?
- [ ] Who approves a concept that several platform teams share?
- [ ] Must the ontology also be available inside Databricks or Fabric?

## Sources and limits

Sources are linked where they are used, and were read on 22 December 2026. The OntologyTools findings come from its code, component lists, skills and the ACME ontology version b-v2.0.

- Snowflake announced a Business Ontology in 2026, but its announcement page could not be opened. It is not assessed here.
- TopBraid EDG, Semaphore, metaphactory and PoolParty are established commercial ontology tools. The searches found too little about proposing ontology changes from documents to judge them.
- “Not stated” and “not found” mean that the pages or code searched did not mention it, not that it is impossible.
