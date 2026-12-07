// The messages above the diagram: what a merge found, an ignored layout file, a failed save, and the
// frame memberships that a less detailed level overruled (spec 0019 FR-9).
import { definedAt, levelLabel, type DiagramGraph, type DroppedFrame, type Level, type SettledFrames } from "../model/index.ts";
import type { LevelLayout, LoadReport } from "../codec/index.ts";

export type BannerKind = "merge" | "parse-error" | "layout-ignored" | "save-failed" | "deleted" | "hidden" | "frame-conflict";

export interface Banner {
  kind: BannerKind;
  message: string;
  /** The level a merge, ignored-file, save or frame-conflict banner is about. */
  level?: Level;
}

/** Banners that a level gets when it is built. */
export const BUILD_BANNERS: BannerKind[] = ["merge", "layout-ignored", "frame-conflict"];

export const levelName = (level: Level) => `level ${level} (${levelLabel(level).split(": ")[1]})`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const withoutBanners = (banners: Banner[], kinds: BannerKind[], level?: Level) =>
  banners.filter((b) => !kinds.includes(b.kind) || (level !== undefined && b.level !== level));

export function mergeBanner(level: Level, report: LoadReport): Banner[] {
  if (!report.added && !report.removed) return [];
  return [{ kind: "merge", level, message: `${capital(levelName(level))}: ${report.added} new, ${report.removed} removed` }];
}

export function levelBanners(level: Level, result: LevelLayout): Banner[] {
  if (result.problem) {
    return [{ kind: "layout-ignored", level, message: `The ${levelName(level)} layout file was ignored: ${result.problem} It is overwritten only when you save that level.` }];
  }
  return result.origin === "file" ? mergeBanner(level, result.report) : [];
}

/** `X left the frame A, because level 2 (basic) puts it in B`; for a cycle, the winner holds A instead. */
function conflictText(graph: DiagramGraph, settled: SettledFrames, { owner, member, winner }: DroppedFrame): string {
  const label = (key: string | undefined) => graph.nodes.find((n) => n.key === key)?.label ?? key;
  const left = `${label(member)} left the frame ${label(owner)}`;
  if (!winner) return left;
  const second = definedAt(settled.choices, winner.owner, member) === winner.level;
  return `${left}, because ${levelName(winner.level)} puts ${second ? "it" : label(owner)} in ${label(winner.owner)}`;
}

/** One banner per level with the memberships that lost against another one (FR-9). */
export function conflictBanners(graph: DiagramGraph, settled: SettledFrames, levels: readonly Level[]): Banner[] {
  return levels.flatMap((level): Banner[] => {
    const lost = settled.dropped.filter((d) => d.level === level && d.reason === "conflict");
    if (!lost.length) return [];
    return [{ kind: "frame-conflict", level, message: `${capital(levelName(level))}: ${lost.map((d) => conflictText(graph, settled, d)).join("; ")}` }];
  });
}
