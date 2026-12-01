# ADR-0010: Keep the diagram look in YAML design guides, checked by the server at start-up with `yaml` and `zod`

- **Status:** accepted
- **Scope:** app `ontology-diagram-editor`
- **Date:** 2026-12-01
- **Related:** spec 0007 (FR-1, FR-8), idea 0007 (Q1, Q8, Q13), [plan 0007](../../specs/0007-diagram-design-guides/plan.md)

## Context
The diagram's look (colours, fonts, sizes, arrowheads, spacing) is written as literals in five places: the canvas CSS, the arrowhead markers, the auto-layout box sizes, the frame margins, and a separate copy for the draw.io export, which has already drifted. Spec 0007 moves every one of these values into one design guide file in YAML (idea Q1). Both the canvas and the draw.io export read it, and later there will be several guides to pick from (idea Q8). A broken guide must stop the start with the file, the key and the reason (FR-8). The app does all ontology work in the browser and keeps the server thin (ADR-0001).

## Decision
We will:
- ship guides as `apps/ontology-diagram-editor/design-guides/<name>.yaml`, with `variant-b.yaml` as the default. The optional `DIAGRAM_EDITOR_GUIDE_FILE` points to another file, for developers and tests;
- add a component **design-guide** (`src/guide/`). Its schema is written with `zod` (exact pinned version), and the guide's TypeScript types are inferred from it. YAML is parsed with `yaml` (exact pinned version). The component has two entry points: `index.ts` (types and pure helpers, bundled for the browser, imports neither package) and `load.ts` (Node only: read, parse, check);
- have the server load and check the guide before it listens. On any error it prints one `<file>: <key>: <reason>` line per problem and exits with code 78. The checked guide goes to the browser in `GET /api/session`;
- pass the guide, or the part a function needs, as an explicit parameter to layout edits, auto-layout, drawing and export. No module keeps a global guide.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Import the YAML into the browser bundle at build time | No API change | The check runs at build time, not at start-up (FR-8); a picker needs a rebuild | Fails FR-8 / AC-9 |
| Hand-written validator, no new package | No dependency | About 150 lines of checks, plus types kept in step by hand; error paths built by hand | More code to keep correct than one small, well-known package |
| JSON Schema with `ajv` | Editor completion through `$schema` | Types generated or duplicated; larger | Can be added later from the zod schema (`z.toJSONSchema`) |
| Global "current guide" module | Few signature changes | Hidden dependency in every pure function; tests cannot use two guides side by side | Breaks the pure `Layout → Layout` rule in spirit and AC-6 / AC-8 tests |

## Consequences
- **Positive:** one source for every visual value; a broken guide never draws a broken diagram; a guide picker later only chooses the path.
- **Negative / trade-offs:** two new runtime dependencies (server side only); many function signatures get a guide or rules parameter; every component that draws or lays out now depends on design-guide (a stable leaf).
- **Follow-up:** app `components.json` and `architecture.md` (new component, edges, section 6 variable), `.env.example`, app `CLAUDE.md` rule "visual values come only from the design guide", the `no-hard-coded-style` test.
