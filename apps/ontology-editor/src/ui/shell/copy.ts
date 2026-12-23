// Copy for draw.io (spec 0003 FR-4, FR-5, FR-9, FR-15, FR-16; ADR-1006): what to copy (session),
// the draw.io XML (drawio-export), one writeText, and the message to show. The XML is built and
// writeText is called before any await, so the browser still sees the click or key press.
import type { DesignGuide, TextMeasurer } from "../../guide/index.ts";
import { toDrawio } from "../../drawio/index.ts";
import { levelLabel, partToCopy, type CopyRefusal, type SessionState } from "../../session/index.ts";

export type CopyResult = { ok: true; notice: string } | { ok: false; notice: string } | { ok: false; error: string };

const EDGE_REFUSED = "An edge cannot be copied on its own. Select shapes, or nothing to copy the whole level.";
const DOT_REFUSED = "A dot cannot be copied on its own. Select shapes, or nothing to copy the whole level.";
const NO_CLIPBOARD = "the browser gives no clipboard access.";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const failed = (reason: string): CopyResult => ({ ok: false, error: `Copy for draw.io failed: ${reason}` });
const reasonOf = (error: unknown) => (error instanceof Error || error instanceof DOMException ? error.message : String(error)) || "unknown error.";

function refusal(refused: CopyRefusal["refused"], state: SessionState): string {
  if (refused === "empty") return `Nothing to copy at level ${levelLabel(state.level)}.`;
  return refused === "edge" ? EDGE_REFUSED : DOT_REFUSED;
}

export function copyForDrawio(state: SessionState, guide: DesignGuide, clipboard: Pick<Clipboard, "writeText"> | undefined, measure?: TextMeasurer): Promise<CopyResult> {
  const part = partToCopy(state);
  if ("refused" in part) return Promise.resolve({ ok: false, notice: refusal(part.refused, state) });
  if (!clipboard?.writeText) return Promise.resolve(failed(NO_CLIPBOARD));
  const result = toDrawio(part, guide, measure);
  const notice = `Copied ${count(result.shapes, "shape")} and ${count(result.edges, "edge")} for draw.io`;
  try {
    return clipboard.writeText(result.xml).then(
      (): CopyResult => ({ ok: true, notice }),
      (error: unknown) => failed(reasonOf(error)),
    );
  } catch (error) {
    return Promise.resolve(failed(reasonOf(error)));
  }
}
