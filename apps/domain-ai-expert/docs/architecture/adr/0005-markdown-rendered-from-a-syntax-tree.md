# ADR-0005: Render the model's Markdown from a syntax tree into Preact elements, never as HTML

- **Status:** accepted
- **Scope:** app `domain-ai-expert`
- **Date:** 2026-12-03
- **Related:** spec [0009](../../specs/0009-readable-answers-and-reasoning-detail/spec.md) (FR-1, FR-2, security NFR), plan [0009](../../specs/0009-readable-answers-and-reasoning-detail/plan.md), idea [0009](../../../../../docs/ideas/0009-readable-answers-and-reasoning-detail.md) (Q2), [ADR-0002](0002-inline-triple-citations-verified-on-the-server.md) (inline citations)

## Context
Claude writes its answers in Markdown, and until spec 0009 the chat showed that text raw, with literal `**`, `#` and `-`. The answer must now render as Markdown (CommonMark plus tables), also while it streams.

Two things make this more than "pick a Markdown library":

1. **The text is untrusted.** It comes from a model that read an ontology file, and either could contain `<script>`, `<img onerror=…>` or `javascript:` links. Rendering must never run script or inject markup.
2. **Citations are live components inside the text.** Each `[[subject predicate object]]` citation (ADR-0002) becomes a Preact chip with click handlers, local state (expanded or not) and a detail level from context, and it can sit anywhere: in a paragraph, a list item, a table cell, inside emphasis. The server gives each citation's character range in the raw text.

Most Markdown libraries produce an HTML string. Putting that string into the page needs `innerHTML` plus a sanitiser, and the chips then have to be mounted into placeholders after every render, which fights Preact's own rendering during streaming.

## Decision
We will parse the answer with **`mdast-util-from-markdown`** and the GFM **table** extension (`micromark-extension-gfm-table`, `mdast-util-gfm-table`) into a Markdown syntax tree (mdast), and render that tree **directly into Preact elements** in a new app component, `markdown-view` (`src/markdown/`). No HTML string is built and `innerHTML` is never used.

- Raw HTML nodes are rendered as text. Links are kept only for `http:`, `https:` and `mailto:`, opening in a new tab with `rel="noopener noreferrer"`; other links are plain text. Images are rendered as their alt text, so the answer cannot make the browser fetch anything.
- Before parsing, each citation's range is replaced by a sentinel of private-use characters (`U+E000`, slot number, `U+E001`). Text nodes are split on sentinels and each slot is drawn by a callback from `chat-ui`, which returns the citation chip.
- Only the table extension is enabled; other GFM features can be added later if a spec asks for them.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| `marked` / `markdown-it` → HTML string → DOMPurify → `innerHTML` | Mature, fast, common | Safety depends on sanitiser config; chips must be mounted into placeholders after each render (portals), awkward while streaming | Weaker by construction on the security NFR, and fights Preact |
| `markdown-it` tokens rendered to Preact ourselves (`html: false`) | Safe, tables built in | Flat open/close token stream must be rebuilt into a tree; larger package for unused features | More glue code than mdast for the same result |
| Own Markdown parser | No dependency | CommonMark lists, emphasis and tables have many edge cases; complexity limits | Cost and risk out of proportion |
| `micromark-extension-gfm` (all of GFM) | Strikethrough, task lists, footnotes, autolinks for free | More surface than the spec asks ("CommonMark plus tables") | Not needed now; a one-line change later |

## Consequences
- **Positive:** XSS-safe by construction (no HTML path at all); citations are ordinary Preact children, so detail levels, clicks and streaming need no special mounting; the renderer is a small component with its own tests.
- **Negative / trade-offs:** three new runtime dependencies (micromark family, ESM, no install scripts) to keep audited; we own the mdast-to-Preact mapping (one function per node type) and must extend it if new node types are enabled; a citation inside a link URL is shown as raw text.
- **Follow-up:** add `markdown-view` to the app's `components.json` with `chat-ui → markdown-view`, update `architecture.md` §3 (plan 0009, T1 and T15); include `src/markdown/**` in the browser `tsconfig.json`.
