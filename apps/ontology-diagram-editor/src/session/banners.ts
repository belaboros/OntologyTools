// The messages above the diagram: what a merge found, an ignored layout file, a failed save, and the
// frames, memberships and grids that a less detailed level overruled (spec 0019 FR-9, spec 0021 FR-12).
import { definedAt, levelLabel, takenAt, type Claim, type DiagramGraph, type DroppedFrame, type GridDirection, type Level, type SettledFrames, type Winner } from "../model/index.ts";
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

interface ConflictContext {
  label: (key: string) => string;
  settled: SettledFrames;
  claims: ReadonlyMap<string, Claim>;
}

/** "a column" or "a row". */
export const barName = (direction: GridDirection) => (direction === "columns" ? "a column" : "a row");

/** What the less detailed level makes of a shape: a bar, a grid or a frame. */
function madeInto({ label, settled }: ConflictContext, dropped: DroppedFrame, winner: Winner): string {
  if (winner.direction) return `${barName(winner.direction)} of the grid ${label(winner.owner)}`;
  if (!dropped.grid) return "a grid";
  return definedAt(settled.choices, winner.owner) === undefined ? "a grid with other classes" : "a frame";
}

/** `X left the frame A, because level 2 (basic) puts it in B`; for a cycle, the winner holds A instead. */
function memberText(ctx: ConflictContext, dropped: DroppedFrame & { member: string }, winner: Winner): string {
  const { owner, member } = dropped;
  const { label, settled, claims } = ctx;
  if (winner.direction || winner.owner === owner) {
    const lost = winner.owner === owner || claims.has(owner) ? label(owner) : "it";
    return `makes ${lost} ${madeInto(ctx, dropped, winner)}`;
  }
  const second = definedAt(settled.choices, winner.owner, member) === winner.level;
  return `puts ${second ? "it" : label(owner)} in ${label(winner.owner)}`;
}

const isMember = (dropped: DroppedFrame): dropped is DroppedFrame & { member: string } => dropped.member !== undefined;

function conflictText(ctx: ConflictContext, dropped: DroppedFrame): string {
  const { owner, member, grid, winner } = dropped;
  const name = ctx.label(owner);
  const lost = member === undefined ? `${name} is no longer a ${grid ? "grid" : "frame"}` : `${ctx.label(member)} left the frame ${name}`;
  if (!winner) return lost;
  return `${lost}, because ${levelName(winner.level)} ${isMember(dropped) ? memberText(ctx, dropped, winner) : `makes it ${madeInto(ctx, dropped, winner)}`}`;
}

/** One banner per level with the choices that lost against another one (FR-9). */
export function conflictBanners(graph: DiagramGraph, settled: SettledFrames, levels: readonly Level[]): Banner[] {
  const labels = new Map(graph.nodes.map((n) => [n.key, n.label]));
  const ctx: ConflictContext = { label: (key) => labels.get(key) ?? key, settled, claims: takenAt(graph, settled.choices, 4).claims };
  return levels.flatMap((level): Banner[] => {
    const lost = settled.dropped.filter((d) => d.level === level && d.reason === "conflict");
    if (!lost.length) return [];
    return [{ kind: "frame-conflict", level, message: `${capital(levelName(level))}: ${lost.map((d) => conflictText(ctx, d)).join("; ")}` }];
  });
}
