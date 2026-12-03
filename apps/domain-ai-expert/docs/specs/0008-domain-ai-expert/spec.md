# Spec 0008 · Domain AI expert: a chat assistant that answers with evidence from an ontology

- **Status:** implemented
- **Scope:** app `domain-ai-expert` (scaffolded and moved here at `/plan`, Q22)
- **Idea:** [0008-domain-ai-expert](../../../../../docs/ideas/0008-domain-ai-expert.md)
- **Last updated:** 2026-12-03

## Problem
An ontology author (the first user is the repo owner, on their own machine) has encoded a domain, such as the ACME analytical platform, in an OWL Turtle file. Getting answers out of it today means reading Turtle or writing SPARQL. A general chatbot answers fluently but makes things up and cannot show where an answer comes from. The author wants a domain expert they can chat with that answers, judges statements, advises and teaches **only from the ontology**, shows the evidence for every claim, and can also state conclusions that follow logically from the ontology without being written in it, together with how they follow.

## Goals
- Answer domain questions in a chat, each factual claim backed by cited triples of the chosen ontology.
- Draw conclusions with a real reasoner, and show the reasoning chain down to stated triples.
- Judge whether a statement (or each part of it) is true, false, unknown or partly true, according to the ontology.
- Act as consultant and teacher: advice, alternatives, next steps, limitations, explanations at a chosen level, all from the ontology.
- Never hallucinate: say "not in the sources" rather than use general knowledge.
- Prove reliability with a golden question set and automatic citation checks.

## Non-goals
- User manuals or other documents as sources (a later idea and spec).
- Vector search and embeddings.
- Full OWL 2 DL reasoning; only RDFS plus an OWL 2 RL subset and the covering-axiom rule (Q10, Q19, Q20). Conclusions that need more (e.g. classification into defined classes, existentials, counting above 1) answer Unknown.
- Several ontology files in one session, or switching files mid-chat (Q13).
- Hosting, authentication, multiple users (Q2, Q4).
- Keeping conversations between restarts (Q15).
- Editing the ontology. The app never writes the `.ttl` file.
- Answers from general knowledge, even when labelled (Q9).

## Users and scenarios
1. As the ontology author, I start the app on an ontology file and ask "What does a PlatformResource need before it can be promoted to production?", so that I get an answer with the triples it rests on.
2. As the author, I paste "Every Dataset is owned by exactly one Team and can be promoted directly from DEV to PROD." and ask whether it is true, so that I get a verdict per part and overall, with evidence.
3. As the author, I ask "Is X a kind of Y?" where it holds only by inference, so that I see "inferred" and the chain of rules and stated triples behind it.
4. As the author, I choose level 1 (newcomer) and ask "Explain environments and promotion", so that the explanation uses only level-1/2 concepts.
5. As the author, I ask about something the ontology does not cover, so that the expert says so, lists what it searched and names what is missing.
6. As the author testing my ontology, I run the golden evaluation after editing the ontology, so that I see whether answer quality held.

## Functional requirements
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-1  | The app runs as a local web server bound to 127.0.0.1 with a browser chat UI. The user picks one `.ttl` file at start (command-line argument, or a picker over the `.ttl` files under a start folder, default `SHARED_DATA_DIR`). | must |
| FR-2  | The app loads and parses the chosen file read-only, never writes it, and reports parse errors with line numbers instead of starting a chat. | must |
| FR-3  | A rule-based reasoner computes the entailments of RDFS plus an OWL 2 RL subset (at least: subClassOf and subPropertyOf transitivity, domain, range, inverseOf, TransitiveProperty, SymmetricProperty, equivalentClass, equivalentProperty, sameAs, hasValue, someValuesFrom/allValuesFrom RL rules, disjointWith and oneOf for contradictions; added at `/plan`, Q23: FunctionalProperty, InverseFunctionalProperty, AllDifferent/differentFrom and max-1 (qualified) cardinality, which the ACME DEV→PRD check needs), **plus one rule beyond OWL 2 RL for covering axioms** (Q20): if x is a C and C ⊑ A1 ⊔ … ⊔ An, and x contradicts every Ai but one, then x is that Ai; if x contradicts all of them, the ontology is inconsistent for x. Every inferred triple records its provenance: the rule and the premise triples. | must |
| FR-4  | A keyword search tool finds ontology elements by IRI local name, `rdfs:label`, `rdfs:comment`, `skos:definition` and other literal annotations, case-insensitively, ranked by relevance. | must |
| FR-5  | Structured graph tools return, for an element: its stated and inferred triples, super- and subclasses, properties with domain/range, restrictions, instances, and neighbours up to a given depth. | must |
| FR-6  | Claude answers through a tool loop: it calls the FR-4/FR-5 tools repeatedly until it has the evidence, capped at a configurable number of tool calls per answer (env, default 10). The UI shows which tool calls ran and with what input. | must |
| FR-7  | Every factual claim in an answer cites one or more triples (subject, predicate, object with IRIs and labels), each marked **stated** or **inferred**. | must |
| FR-8  | Every claim resting on an inferred triple shows its reasoning chain: a tree from the triple through rules and premises, ending in stated triples only. | must |
| FR-9  | Before an answer is shown, the app checks each cited triple against the stated graph and the reasoner's output. A citation that matches neither is shown as **unverified**, and an answer containing one is visibly flagged. | must |
| FR-10 | When the evidence is not enough, the expert answers that the ontology does not cover the question, lists the searches it ran and says what is missing. It never answers from general knowledge. | must |
| FR-11 | Statement checking: the expert splits a statement into atomic parts, gives each a verdict of **True** (entailed), **False** (contradicts the ontology, e.g. disjointness, cardinality, oneOf) or **Unknown** (neither), with evidence, and an overall verdict: True, False or Unknown when all parts agree, **Partly** otherwise. Missing facts are never treated as False (open world). | must |
| FR-12 | Status annotations: elements with status EXCLUDED are never used as evidence; evidence from DRAFT or FROM_SOURCE_ONTOLOGY elements is labelled **unconfirmed**. A file without status annotations treats every element as confirmed. | must |
| FR-13 | A conversation is multi-turn: follow-up questions see the earlier turns. Conversations live in memory only and a "new conversation" action starts afresh. | must |
| FR-14 | Teacher level: the user chooses a level 1–3 (default 3). Explanations use only elements at or below that `:level` (unlevelled elements count as level 1); level-4 elements are left out unless the user asks for them by name or chooses "show technical". | should |
| FR-15 | Consultation: questions about how to use the domain, alternatives, next steps in a process and limitations are answered from the ontology's relations (e.g. step order, constraints, disjoint alternatives), with citations as in FR-7. | should |
| FR-16 | Clicking a cited IRI shows that element's stated and inferred triples in a side panel. | should |
| FR-17 | Replies stream as they are produced; after each answer the UI shows input/output tokens, estimated cost and elapsed time. | should |
| FR-18 | If the reasoner finds the ontology inconsistent (e.g. an individual in two disjoint classes), the UI shows the inconsistency with its chain when the file loads, and answers that depend on it say so. | should |
| FR-19 | A golden evaluation set (about 20 questions and statements over a committed copy of the ACME analytical platform ontology, each with the expected verdict and the IRIs the answer must cite) and a command that runs it against the live Claude API and reports the pass rate per item and overall. | must |
| FR-20 | Export the current conversation, with citations and chains, as a Markdown file downloaded by the browser. | could |

## Apps and shared data affected
- **New app** `domain-ai-expert` (TypeScript, like the existing app; stack decided in `/plan`). It gets an entry in the root `components.json` and the system map.
- **Reads** an ontology `.ttl` file chosen by the user, by default from `SHARED_DATA_DIR` (e.g. `data/ontology-acme-analytical-platform/`). `/plan` decides whether that folder becomes a registered dataset with a contract or the file stays a user-chosen local input, as for `ontology-diagram-editor`. **Writes** no shared data.
- No library changes, no other app changes, no dataset contract changes.
- **Base env:** uses the existing `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `SHARED_DATA_DIR`. App-only variables (port, tool-call cap, price per token for the cost estimate) go into `apps/domain-ai-expert/.env.example`.

## Non-functional requirements
- **Privacy:** ontology content and questions go to the Anthropic API and nowhere else. The server listens on 127.0.0.1 only. The API key comes only from the layered environment and is never sent to the browser or logged.
- **Performance:** loading and reasoning over the ACME v2 ontology (about 18 KB of Turtle) takes under 2 s. Each keyword or graph tool call returns in under 200 ms on that file.
- **Cost:** no hard cap besides the tool-call cap (Q17). Cost is visible per answer.
- **Reliability:** the golden set reaches a pass rate of at least 90 %. Deterministic tests never call the live API; they use recorded or stubbed model responses.
- **Determinism:** the reasoner's output and chains are the same on every run for the same file.

## Acceptance criteria
- [x] AC-1 (FR-1): Given the app is started with a `.ttl` path, when the browser opens the printed URL on 127.0.0.1, then a chat for that file is shown. Started without a path, it lists the `.ttl` files under the start folder to choose from. A request to the server's non-loopback address is not served.
- [x] AC-2 (FR-2): Given a `.ttl` with a syntax error, when it is chosen, then the UI shows the error with its line number and no chat starts. After any session, the file's bytes and modification time are unchanged.
- [x] AC-3 (FR-3): Given a test fixture ontology covering each listed rule, when the reasoner runs, then it produces exactly the expected inferred triples, each with the expected rule name and premises (unit test per rule). For the covering-axiom rule: an individual that contradicts all but one member of a covering union is typed with that member; one that contradicts all members is reported as an inconsistency.
- [x] AC-4 (FR-4): Given the ACME fixture, when keyword-searching a term that occurs only in a `skos:definition`, in a mixed-case label and in a local name, then each matching element is returned, and an element with an exact label match ranks above partial matches.
- [x] AC-5 (FR-5): Given the ACME fixture, when the graph tools are called for a known class, then they return its stated and inferred super- and subclasses, restrictions and instances, matching an expected snapshot.
- [x] AC-6 (FR-6): Given a stubbed model that requests tool calls forever, when a question is asked, then the loop stops after the configured cap, the answer says the cap was reached, and the UI lists every tool call with its input.
- [x] AC-7 (FR-7, FR-9): Given a recorded model answer citing one existing triple, one inferred triple and one non-existent triple, when it is shown, then the first is marked stated, the second inferred, the third unverified, and the answer carries the "contains unverified evidence" flag.
- [x] AC-8 (FR-8): Given an inferred citation, when its chain is expanded, then every leaf of the tree is a stated triple in the file and every inner node names a rule from FR-3.
- [x] AC-9 (FR-10): Given a golden item whose topic is absent from the ontology, when it is asked, then the answer states the ontology does not cover it, lists the searches run and cites no triples.
- [x] AC-10 (FR-11): Given golden statements with expected verdicts (at least one each of True, False by disjointness or cardinality, Unknown, a compound statement that is Partly, and "a PlatformResource can be promoted directly from DEV to PRD", expected False through the ACME covering axiom), when they are checked, then each part's verdict and the overall verdict match the expected ones, and no part is False only because a fact is missing.
- [x] AC-11 (FR-12): Given a fixture with an EXCLUDED and a DRAFT element relevant to a question, when the tools return evidence, then the EXCLUDED element never appears and DRAFT evidence is labelled unconfirmed. A fixture without status annotations shows no unconfirmed labels.
- [x] AC-12 (FR-13): Given a first question about a class and the follow-up "and its subclasses?", when the follow-up is answered (stubbed model), then the model request contains the earlier turns. After "new conversation" it does not.
- [x] AC-13 (FR-14): Given level 1 is chosen, when the tools serve an explanation request, then no element with `:level` above 1 (other than ones the user named) is returned to the model.
- [x] AC-14 (FR-15): Given golden consultation items (next step in the promotion process, an alternative, a limitation), when they are asked, then the answers cite the IRIs listed as required for those items.
- [x] AC-15 (FR-16): Given an answer with a cited IRI, when it is clicked, then the side panel lists that element's stated and inferred triples (component test).
- [x] AC-16 (FR-17): Given a stubbed streaming model, when an answer arrives, then text appears incrementally and, at the end, tokens, estimated cost and elapsed time are shown.
- [x] AC-17 (FR-18): Given a fixture with an individual typed with two disjoint classes, when it loads, then the UI shows an inconsistency notice with its chain.
- [x] AC-18 (FR-19): The evaluation command runs the golden set against the live API and prints a per-item result and an overall pass rate. On the committed ACME fixture the pass rate is at least 90 %. Without `ANTHROPIC_API_KEY` it exits non-zero with a clear message.
- [x] AC-19 (FR-20): Given a conversation with citations and a chain, when exported, then the Markdown file contains every question, answer, citation and chain.
- [x] AC-20 (NFR performance): Given the ACME v2 fixture, then loading plus reasoning takes under 2 s and each tool call under 200 ms (timed test).
- [x] AC-21 (NFR privacy): The API key never appears in any HTTP response to the browser or in logs (test inspects responses and log output with a known dummy key).

## Edge cases and failure modes
- **API key missing or invalid, rate limit, network error:** the chat shows a clear error for that turn; the conversation and the loaded ontology stay intact; the user can retry.
- **Very large ontology:** reasoning takes longer. The UI shows progress and the app refuses files above a configurable size with a message (limit decided in `/plan`).
- **Ontology imports (`owl:imports`):** not followed in v1. The UI says which imports were ignored.
- **Blank nodes** (restrictions, lists): cited through their owning named element with the full restriction shown, since blank nodes have no IRI.
- **Inconsistent ontology:** see FR-18. Answers do not use triples that only follow from the contradiction without saying so.
- **Model cites a triple in a different form** (e.g. a label instead of an IRI): FR-9 marks it unverified rather than guessing.
- **Model answers without any citation:** the answer is flagged unverified (FR-9) and the golden eval counts it as a failure.
- **Question in another language than the ontology's labels:** keyword search may miss. The model may retry with translated terms; if still nothing, FR-10 applies.
- **The ontology file changes on disk during a session:** the session keeps the version loaded at start; the user reloads to pick up changes.
- **Golden set drift:** the eval runs on a committed fixture copy, so editing the live `data/` ontology does not break it. Refreshing the fixture is a deliberate change.

## Open questions
- None at spec level. For `/plan`: the reasoner library (an existing JS rule engine, or one written for these rules), whether `data/ontology-*` becomes a registered dataset with a contract, the size limit, and the price table for the cost estimate.
