// One citation chip at the global detail level (spec 0009, FR-3–FR-7): 1 a coloured ▸ marker, 2 the
// triple on one clipped line, 3 the triple with its status word, badges and the chain behind a toggle.
// A click on a level-1 or level-2 chip shows it at level 3 until it is folded or the level changes.
import { useContext, useState } from "preact/hooks";
import type { CitationDto } from "../../api/index.ts";
import { DetailContext } from "../detail.ts";
import { ChainView } from "./Chain.tsx";
import { TripleText, type OnElement } from "./Triple.tsx";

function warnings(c: CitationDto): string[] {
  return [c.unconfirmed ? "unconfirmed" : "", c.dependsOnInconsistency ? "depends on the inconsistency" : ""].filter(Boolean);
}

/** The ⚠ mark; focusable only at level 3, never inside the compact chip's own button. */
function WarnMark({ citation, focusable = false }: { citation: CitationDto; focusable?: boolean }) {
  const names = warnings(citation);
  if (names.length === 0) return null;
  const said = names.join("; ");
  return (
    <span class="warn-mark" title={said} aria-label={`warning: ${said}`} tabIndex={focusable ? 0 : undefined}>
      ⚠
    </span>
  );
}

function Badges({ citation }: { citation: CitationDto }) {
  return (
    <>
      <span class="status">{citation.status}</span>
      {citation.unconfirmed && <span class="badge">unconfirmed</span>}
      {citation.dependsOnInconsistency && <span class="badge warn">depends on the inconsistency</span>}
    </>
  );
}

function FullChip({ citation, onElement, onFold }: { citation: CitationDto; onElement: OnElement; onFold?: (() => void) | undefined }) {
  return (
    <span class={`chip full ${citation.status}`} data-testid="chip" data-status={citation.status}>
      {onFold && (
        <button type="button" class="fold" aria-label="Fold citation" onClick={onFold}>
          ▾
        </button>
      )}
      <TripleText triple={citation.triple ?? citation.raw} onElement={onElement} /> <Badges citation={citation} />
      <WarnMark citation={citation} focusable />
      {citation.chain && (
        <details class="chain-toggle">
          <summary aria-label="Reasoning chain">▸</summary>
          <ChainView chain={citation.chain} />
        </details>
      )}
    </span>
  );
}

function CompactChip({ citation, level, onOpen }: { citation: CitationDto; level: 1 | 2; onOpen: () => void }) {
  const triple = citation.triple ?? citation.raw;
  const warn = warnings(citation);
  const name = `${citation.status} citation: ${triple}${warn.length ? `; ${warn.join(", ")}` : ""}`;
  return (
    <button type="button" class={`chip compact level-${level} ${citation.status}`} data-testid="chip" data-status={citation.status} aria-label={name} title={triple} onClick={onOpen}>
      {level === 1 ? "▸" : <span class="chip-triple">{triple}</span>}
      <WarnMark citation={citation} />
    </button>
  );
}

export function Citation({ citation, onElement }: { citation: CitationDto; onElement: OnElement }) {
  const { level, generation } = useContext(DetailContext);
  const [openedAt, setOpenedAt] = useState<number | undefined>();
  const opened = openedAt === generation;
  if (level === 3 || opened) return <FullChip citation={citation} onElement={onElement} onFold={opened && level !== 3 ? () => setOpenedAt(undefined) : undefined} />;
  return <CompactChip citation={citation} level={level} onOpen={() => setOpenedAt(generation)} />;
}

/** A citation still streaming in: no status yet. */
export function PendingCitation({ raw }: { raw: string }) {
  return (
    <span class="chip pending" data-testid="chip-pending" title={raw} aria-label={`citation being checked: ${raw}`}>
      ▸
    </span>
  );
}
