// The read-only source pane (FR-3, FR-20): line numbers, token highlighting, highlighted ranges
// scrolled into view, and a click on a line that defines an element selects that element.
import { useEffect, useRef } from "preact/hooks";
import type { HighlightSpan, SourceRange } from "../../model/index.ts";

export interface SourceViewProps {
  text: string;
  /** Highlight spans per line; without them the lines are shown plain. */
  lines?: HighlightSpan[][] | undefined;
  /** Line ranges of the selected element. */
  highlighted: readonly SourceRange[];
  lineIndex?: ((line: number) => string | undefined) | undefined;
  onSelect?: ((key: string) => void) | undefined;
}

function plain(text: string): HighlightSpan[][] {
  return text.split("\n").map((line) => (line ? [{ text: line }] : []));
}

function isMarked(line: number, ranges: readonly SourceRange[]): boolean {
  return ranges.some((r) => line >= r.startLine && line <= r.endLine);
}

function Line({ number, spans, marked, onClick }: { number: number; spans: HighlightSpan[]; marked: boolean; onClick: () => void }) {
  return (
    <div class={marked ? "line hl" : "line"} data-line={number} onClick={onClick}>
      <span class="ln">{number}</span>
      <span class="code">{spans.map((s, i) => (s.cls ? <span key={i} class={`tok-${s.cls}`}>{s.text}</span> : s.text))}</span>
    </div>
  );
}

export function SourceView({ text, lines, highlighted, lineIndex, onSelect }: SourceViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const rows = lines && lines.length === text.split("\n").length ? lines : plain(text);
  const first = highlighted[0]?.startLine;
  useEffect(() => {
    if (first === undefined) return;
    const row = root.current?.querySelector(`[data-line="${first}"]`);
    if (row && typeof row.scrollIntoView === "function") row.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [first, highlighted]);
  const click = (line: number) => {
    const key = lineIndex?.(line);
    if (key && onSelect) onSelect(key);
  };
  return (
    <div class="source" ref={root} aria-label="Turtle source" role="region">
      {rows.map((spans, i) => (
        <Line key={i} number={i + 1} spans={spans} marked={isMarked(i + 1, highlighted)} onClick={() => click(i + 1)} />
      ))}
    </div>
  );
}
