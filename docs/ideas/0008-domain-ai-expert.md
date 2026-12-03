# 0008 · Domain AI expert: a chat assistant that answers with evidence from ontologies and manuals

- **Status:** done
- **Scope:** domain-ai-expert (new app)
- **Captured:** 2026-12-03
- **Spec:** [spec 0008](../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/spec.md)

## Original idea

> Create a new application within the git repository: "domain-ai-expert".
>
> Use-cases:
> - answer questions reliably (with an evidence) within its (business or technical) domain
> - provide consultation just like a human expert
> - decide whether an input statement (or part of a statement) is true or false
> - give advice how to use the domain area, possible alternatives, next steps in processes, limitations
> - act as a teacher: explains concepts, relations, processes, ...
>
> Key capabilities and info:
> - accessible via a chat user interface
> - uses ontology and/or user manuals as the source of its domain knowledge
> - uses reasoning engines and various search engines: keyword search, vector search, agentic search, ... 
> - provides evidence and avoids hallucination
> - can infer/deduct conclusions from its sources

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-12-03 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] I propose the scope is a NEW app `domain-ai-expert` that only READS the existing ontology files under data/ (e.g. ontology-acme-analytical-platform) and writes nothing shared — so no dataset contract, no library, no other app affected. Does that fit?
**Options offered:** New app, reads only (Recommended) · New app + shared library (scope = system) · New app, own private sources
**A:** New app, reads only (Recommended)
**Effect:** Scope = new app `domain-ai-expert`; spec starts at the root and moves into the app when `/plan` scaffolds it. Reading `data/ontology-*` is registered as a dataset read in `/plan`.

### 2026-12-03 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] Who is the first real user, and in which situation will they open the chat?
**Options offered:** Me, locally · Platform end-users (hosted) · Newcomers learning (teacher use-case)
**A:** Me, locally
**Effect:** Primary user is the ontology author on their own machine; no auth, no multi-user.

### 2026-12-03 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] Which knowledge sources must the first version support?
**Options offered:** Ontology only (Recommended) · Ontology + manuals · Manuals only
**A:** Ontology only (Recommended)
**Effect:** v1 knowledge source = OWL Turtle ontologies; user manuals become a non-goal for this spec (later idea/spec).

### 2026-12-03 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Where does the chat UI run?
**Options offered:** Local browser app (Recommended) · Terminal / CLI chat · Hosted multi-user
**A:** Local browser app (Recommended)
**Effect:** Local Node server on 127.0.0.1 with a browser chat UI, Claude API via the base env (`ANTHROPIC_API_KEY`, `CLAUDE_MODEL`).

### 2026-12-03 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] What must count as 'evidence' in an answer?
**Options offered:** Cited triples + IRIs (Recommended) · Element links only · Triples + reasoning chain
**A:** I prefere cited triples + IRIs and reasoning chain. Please explain the impact of adding a "reasoning chain".
**Effect:** Evidence = cited triples with IRIs, plus a reasoning chain for inferred conclusions (pending the impact explanation in Q6).

### 2026-12-03 · spec · Q6
**Asked by:** user
**Q:** Please explain the impact of adding a "reasoning chain".
**Options offered:** free text
**A:** (Claude's summary) A reasoning chain shows, for each inferred claim, the derivation: which rule combined which stated triples (recursively, down to stated facts). Impact: (1) the reasoner must record provenance for every inferred triple, which is cheap and exact for rule-based reasoning (RDFS + OWL 2 RL rules) but expensive for full OWL DL, where finding justifications is worst-case exponential and off-the-shelf DL reasoners do not return them cheaply; so a chain effectively limits v1 to RDFS/OWL-RL entailments and leaves full DL out. (2) More code: provenance store, chain rendering (collapsible tree under each inferred claim). (3) Longer answers and more tokens, since the chain is passed to and explained by the LLM. (4) Benefit: inferred claims become checkable and testable deterministically, and hallucinated "inferences" become detectable because a chain must bottom out in stated triples.
**Effect:** Proposed: rule-based reasoner with provenance (RDFS + an OWL 2 RL subset); full OWL DL reasoning a non-goal. Confirmed in the next question.

### 2026-12-03 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the expert infer/deduce conclusions not stated directly in the ontology?
**Options offered:** OWL reasoner + LLM (Recommended) · LLM reasoning over cited facts · No inference in v1
**A:** OWL reasoner + LLM (Recommended)
**Effect:** A reasoner produces entailed triples marked "inferred" with their justification; the LLM only explains them.

### 2026-12-03 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Which search methods must v1 have (the idea lists keyword, vector, agentic)?
**Options offered:** Keyword search · Structured/graph queries · Vector search · Agentic search (multi-select)
**A:** Keyword search, Structured/graph queries
**Effect:** v1 = keyword search + structured graph queries; vector search is a non-goal for v1. Agentic iteration clarified in a follow-up question.

### 2026-12-03 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] When the ontology does not contain enough to answer (or to judge a statement true/false), what should happen?
**Options offered:** Say 'not in sources' (Recommended) · Allow labelled general knowledge · Ask a follow-up
**A:** Say 'not in sources' (Recommended)
**Effect:** No general-knowledge answers: the expert says the ontology does not cover it, what it searched and what is missing.

### 2026-12-03 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Given that impact, which reasoning power should v1 have (every inferred claim shows its chain)?
**Options offered:** RDFS + OWL 2 RL subset (Recommended) · RDFS only · Full OWL DL
**A:** RDFS + OWL 2 RL subset (Recommended)
**Effect:** Rule-based reasoner covering RDFS and an OWL 2 RL subset, with exact reasoning chains; full OWL DL reasoning is a non-goal.

### 2026-12-03 · spec · Q11
**Asked by:** Claude
**Q:** [spec · clarifying question] Should Claude iterate over the search tools on its own (call keyword search, then graph queries, then more) until it has enough evidence?
**Options offered:** Yes, bounded loop (Recommended) · Single retrieval pass
**A:** Yes, bounded loop (Recommended)
**Effect:** Agentic tool loop with a per-answer cap on tool calls; the UI shows which searches ran.

### 2026-12-03 · spec · Q12
**Asked by:** Claude
**Q:** [spec · clarifying question] An ontology is open-world: a missing fact isn't false. What verdicts should 'is this statement true?' return?
**Options offered:** True / False / Unknown (Recommended) · True / False · True / False / Unknown / Partly
**A:** True / False / Unknown / Partly
**Effect:** Verdicts per statement part are True / False / Unknown (False only on contradiction); a compound statement also gets an overall verdict, which is Partly when its parts disagree.

### 2026-12-03 · spec · Q13
**Asked by:** Claude
**Q:** [spec · clarifying question] Which ontology does a chat session use?
**Options offered:** One file, chosen at start (Recommended) · Several files merged · Switchable mid-chat
**A:** One file, chosen at start (Recommended)
**Effect:** Each chat session is bound to one .ttl file chosen at start; multi-file merging and switching are non-goals.

### 2026-12-03 · spec · Q14
**Asked by:** Claude
**Q:** [spec · clarifying question] The ACME ontology marks elements with :status (FROM_SOURCE_ONTOLOGY / DRAFT / CONFIRMED / EXCLUDED) and :level (1–4). How should the expert treat them?
**Options offered:** Honour both (Recommended) · Status only · Treat all triples equally
**A:** Honour both (Recommended)
**Effect:** EXCLUDED elements are ignored; evidence from DRAFT / FROM_SOURCE_ONTOLOGY is labelled "unconfirmed"; teacher explanations follow a chosen level (L1–L3), L4 hidden unless asked. Files without these annotations treat everything as confirmed and unlevelled.

### 2026-12-03 · spec · Q15
**Asked by:** Claude
**Q:** [spec · clarifying question] Should conversations be kept between app restarts?
**Options offered:** No, in-memory only (Recommended) · Saved locally
**A:** No, in-memory only (Recommended)
**Effect:** Conversations live in memory only; export to Markdown is offered.

### 2026-12-03 · spec · Q16
**Asked by:** Claude
**Q:** [spec · clarifying question] How should we prove v1 is 'reliable' (definition of done)?
**Options offered:** Golden Q&A set + citation checks (Recommended) · Citation checks only · Manual judgement
**A:** Golden Q&A set + citation checks (Recommended)
**Effect:** A committed golden set (~20 questions/statements on the ACME ontology) with an eval command against the live API and a pass-rate target; plus deterministic citation checks.

### 2026-12-03 · spec · Q17
**Asked by:** Claude
**Q:** [spec · clarifying question] Any limits on cost or latency per answer?
**Options offered:** Soft limits, shown (Recommended) · Hard cap per answer · Don't care for v1
**A:** Soft limits, shown (Recommended)
**Effect:** Streaming replies; tokens, estimated cost and time shown per answer; only the tool-call cap is a hard limit.

### 2026-12-03 · spec · Q18
**Asked by:** Claude
**Q:** [spec · approval] Approve spec 0008 (new app domain-ai-expert: local chat over one ontology file, cited stated/inferred triples with reasoning chains from an RDFS+OWL 2 RL reasoner, True/False/Unknown/Partly verdicts, keyword + graph tools in a capped tool loop, golden set ≥90% pass rate; manuals, vector search and full DL out of scope)?
**Options offered:** Approve · Changes needed
**A:** What is the difference between "full OWL 2 DL reasoning" and "only RDFS plus an OWL 2 RL subset"?
**Effect:** Not approved yet; answered as Q19, then a decision on covering axioms was asked.

### 2026-12-03 · spec · Q19
**Asked by:** user
**Q:** What is the difference between "full OWL 2 DL reasoning" and "only RDFS plus an OWL 2 RL subset"?
**Options offered:** free text
**A:** (Claude's summary) RDFS + OWL 2 RL is forward rule application over stated triples: polynomial, sound, every conclusion has a short exact chain (rule + premises), but incomplete: no reasoning by cases (unions in superclass position), no anonymous individuals implied by existentials, no classification into defined classes, cardinality only "at most 1", no complement. Full OWL 2 DL (tableau reasoners such as HermiT or Pellet, JVM) is complete, but justifications are expensive (worst-case exponential). Effect: under RL some questions get Unknown where DL would give True/False (safe, never wrong, but weaker). Concrete case: ACME v2 `:PromotionStep` has the covering axiom `rdfs:subClassOf [owl:unionOf (:LAB_to_DEV :DEV_to_ACC :ACC_to_PRD)]`, meant to make a DEV→PRD step a contradiction; OWL 2 RL cannot use a union in superclass position, so "can be promoted directly from DEV to PRD" would be Unknown, not False.
**Effect:** Raised the question whether v1 should also support covering axioms (Q20).

### 2026-12-03 · spec · Q20
**Asked by:** Claude
**Q:** [spec · clarifying question] OWL 2 RL cannot use ACME's covering axiom (PromotionStep ⊑ LAB_to_DEV ⊔ DEV_to_ACC ⊔ ACC_to_PRD), so 'promote directly DEV→PRD' would be Unknown, not False. What should v1 do?
**Options offered:** RL + covering-axiom rule (Recommended) · Pure RL, accept Unknown · Full OWL 2 DL reasoner
**A:** RL + covering-axiom rule (Recommended)
**Effect:** Added a bounded case-analysis rule for covering axioms to FR-3 and AC-3/AC-10 of spec 0008; full DL stays a non-goal.

### 2026-12-03 · spec · Q21
**Asked by:** Claude
**Q:** [spec · approval] Approve spec 0008 now? Same as before (new app domain-ai-expert, local chat over one ontology, cited stated/inferred triples with reasoning chains, True/False/Unknown/Partly verdicts, keyword + graph tools in a capped tool loop, golden set ≥90%), with one change: the reasoner is RDFS + OWL 2 RL subset PLUS a covering-axiom rule, so 'promote directly DEV→PRD' is False with its chain (new golden item).
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Spec 0008 approved; idea status set to specified; ideas and specs indexes updated.

### 2026-12-03 · plan · Q22
**Asked by:** Claude
**Q:** [plan · design choice] Spec 0008 needs a new app `domain-ai-expert`. Should I scaffold it now (tools/monorepo/new.sh registers it in the root components.json and creates apps/domain-ai-expert/ with docs folders)? Then the spec moves into the app and plan.md, tasks.md and the app ADRs go there.
**Options offered:** Scaffold now (Recommended) · Make it task T1
**A:** Scaffold now (Recommended)
**Effect:** App scaffolded during `/plan`; spec 0008 moved to `apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/`; plan, tasks and app ADRs written there.

### 2026-12-03 · plan · Q23
**Asked by:** Claude
**Q:** [plan · design choice] Which reasoner should compute RDFS + OWL 2 RL entailments with a chain for each one (FR-3, FR-8), including the covering-axiom rule? For ACME's DEV→PRD check it also needs FunctionalProperty and AllDifferent.
**Options offered:** Own TS rule engine (Recommended) · EYE-JS (eyereasoner) · N3.js built-in Reasoner
**A:** Own TS rule engine (Recommended)
**Effect:** App ADR domain-ai-expert/ADR-0001: a forward-chaining rule engine in TypeScript with provenance per inferred triple; FunctionalProperty, AllDifferent/differentFrom and max-1 cardinality rules added to the FR-3 rule list (allowed by its "at least").

### 2026-12-03 · plan · Q24
**Asked by:** Claude
**Q:** [plan · design choice] How should the app get its ontology file? The spec leaves open whether data/ontology-acme-analytical-platform becomes a registered dataset with a contract.
**Options offered:** User-chosen file (Recommended) · Register a dataset
**A:** User-chosen file (Recommended)
**Effect:** No dataset and no `reads` edge (as ADR-0018); recorded in root ADR-0021. The golden set runs on a committed fixture copy inside the app.

### 2026-12-03 · plan · Q25
**Asked by:** Claude
**Q:** [plan · design choice] Who decides a statement's True / False / Unknown verdict (FR-11)?
**Options offered:** Reasoner decides (Recommended) · Claude decides from evidence
**A:** Reasoner decides (Recommended)
**Effect:** App ADR domain-ai-expert/ADR-0002: a `check_statement` tool runs the reasoner over ontology + hypothesis triples; the UI shows the tool's verdicts, Claude explains them.

### 2026-12-03 · plan · Q26
**Asked by:** Claude
**Q:** [plan · approval] Approve plan 0008? Summary: TypeScript app using the diagram editor's stack plus @anthropic-ai/sdk. Our own rule reasoner with one recorded derivation per inferred triple and the covering-axiom rule (DEV→PRD comes out False through FunctionalProperty + AllDifferent). Four tools (search, describe, neighbours, check_statement) in a manual streaming tool loop capped at 10 calls. Claude cites inline as [[s p o]] and the server marks each citation stated, inferred or unverified. Verdicts come from the reasoner. Session runs on the server, the browser is a thin SSE chat view. Golden eval command (live API, ≥90%). 26 tasks, root ADR-0021 + app ADRs 0001–0004.
**Options offered:** Approve · Changes needed
**A:** Approve
**Effect:** Plan 0008 approved; root ADR-0021 and domain-ai-expert/ADR-0001–0004 accepted; idea status planned; ideas and specs indexes updated.

### 2026-12-03 · implement · Q27
**Asked by:** Claude
**Q:** [implement · missing key] T25's last step is the live golden eval (19 items in eval/golden.yaml against the ACME fixture, roughly 20 × a few US cents with Claude Opus 5.5). There is no root .env yet, so ANTHROPIC_API_KEY, CLAUDE_MODEL, SHARED_DATA_DIR and LOG_LEVEL are all missing. How do you want to handle it?
**Options offered:** I'll set the key, then run · I'll run it myself later · Skip it for this review
**A:** I copied the .env file and added the API key. Proceed with the test.
**Effect:** Claude runs the live golden eval (T25) with `--record` and records the pass rate and cost in tasks.md and the review.

### 2026-12-03 · implement · Q28
**Asked by:** Claude
**Q:** [implement · gate failure] pre-commit fails only on one test in the other app, ontology-diagram-editor: its 200-element auto-layout must finish in under 3 s, and it took 3.03–3.21 s in some runs. It passed when run alone, and that app has no changes in this work, so it looks like a flaky timing test on a loaded machine. T26 asks for a clean pre-commit run. What should I do?
**Options offered:** Tick T26, note the flake · Rerun on a quieter machine · Fix the editor test now
**A:** Tick T26, note the flake
**Effect:** T26 ticked with a note in tasks.md: the only pre-commit failure is the editor's timing test (pre-existing, unrelated to spec 0008), to be handled separately.
