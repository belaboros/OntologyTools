// The markers an answer carries (domain-ai-expert/ADR-1002): `[[s p o]]` citations and the final
// `[[not-covered: <what is missing>]]` marker (FR-10).
export interface CitationMarker {
  raw: string;
  start: number;
  end: number;
}

export interface Markers {
  citations: CitationMarker[];
  notCovered?: string;
}

const NOT_COVERED = "not-covered:";

export function extractMarkers(text: string): Markers {
  const out: Markers = { citations: [] };
  let from = 0;
  for (;;) {
    const start = text.indexOf("[[", from);
    if (start < 0) break;
    const close = text.indexOf("]]", start + 2);
    if (close < 0) break;
    const inner = text.slice(start + 2, close).trim();
    if (inner.toLowerCase().startsWith(NOT_COVERED)) out.notCovered = inner.slice(NOT_COVERED.length).trim();
    else out.citations.push({ raw: inner, start, end: close + 2 });
    from = close + 2;
  }
  return out;
}
