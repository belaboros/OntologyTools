// Class shapes in grids (spec 0022 FR-5, FR-6, FR-13; ADR-1017). A class has one place in the diagram, and any
// other use of it wins over a heading, whatever the level: the grid then shows grey text. `settleFrames` is the
// one function that settles choices.
import { usedAs, type Heading, type Taken } from "./claims.ts";
import { noFrames, settleRound, takenAt, type ClassUse, type DroppedFrame, type FrameChoices, type LevelFrames, type SettledFrames, type Winner } from "./frame-choices.ts";
import type { Level } from "./graph.ts";
import { withClassShapes } from "./grids.ts";
import type { GraphPart } from "./links.ts";

/** The first of the classes that something else than the grid uses. */
export function classInUse(taken: Taken, grid: string, classes: readonly string[]): ClassUse | undefined {
  for (const cls of classes) {
    const use = usedAs(taken, cls, grid);
    if (use) return { class: cls, use };
  }
  return undefined;
}

/** The first grid, by level and then in the order they were made, with a class that is in use elsewhere. */
function firstImpossible(taken: Taken): DroppedFrame | undefined {
  for (const [owner, { level, choice }] of taken.grids) {
    const classUse = choice.classShapes && classInUse(taken, owner, [choice.columns.class, choice.rows.class]);
    if (classUse) return { level, owner, reason: "conflict", classUse };
  }
  return undefined;
}

/** The choices with grey text in one grid. */
function withGreyText(choices: FrameChoices, { level, owner }: DroppedFrame): FrameChoices {
  const own = choices[level]!;
  return { ...choices, [level]: { ...own, grids: { ...own.grids, [owner]: withClassShapes(own.grids![owner]!, false) } } };
}

/**
 * Keeps the choices that are valid and reports the others (see `settleRound`). A grid whose class shapes are not
 * possible gets grey text, and everything is settled again: its classes may now be free for another grid. Each
 * round changes one grid, so this ends.
 */
export function settleFrames(graph: GraphPart, choices: FrameChoices): SettledFrames {
  const lost: DroppedFrame[] = [];
  let asked = choices;
  for (;;) {
    const { choices: settled, dropped, taken } = settleRound(graph, asked);
    const next = firstImpossible(taken);
    if (!next) return { choices: settled, dropped: [...dropped, ...lost] };
    lost.push(next);
    asked = withGreyText(asked, next);
  }
}

const headingWinner = ({ grid, level, direction }: Heading): Winner => ({ owner: grid, level, direction, heading: true });

/** What a level defines without the entries that use a heading, and those entries. */
function splitLevel(own: LevelFrames, level: Level, headings: Taken["headings"]): { kept: LevelFrames; dropped: DroppedFrame[] } {
  const dropped: DroppedFrame[] = [];
  const isFree = (key: string, entry: Pick<DroppedFrame, "owner" | "member" | "grid">): boolean => {
    const heading = headings.get(key);
    if (heading) dropped.push({ level, ...entry, reason: "conflict", winner: headingWinner(heading) });
    return !heading;
  };
  const made = own.made.filter((owner) => isFree(owner, { owner }));
  const members: LevelFrames["members"] = {};
  for (const [owner, list] of Object.entries(own.members)) {
    const kept = list.filter((member) => isFree(headings.has(owner) ? owner : member, { owner, member }));
    if (kept.length) members[owner] = kept;
  }
  const grids = Object.entries(own.grids ?? {}).filter(([owner, grid]) => isFree(owner, { owner, grid }));
  return { kept: { ...noFrames(), made, members, ...(grids.length ? { grids: Object.fromEntries(grids) } : {}) }, dropped };
}

/**
 * Leaves out what `level` and the more detailed levels define for a heading of a grid from a less detailed level.
 * Undo and redo put back choices that were made before that grid, and must not change it.
 */
export function withoutHeadingUses(graph: GraphPart, choices: FrameChoices, level: Level): SettledFrames {
  const { headings } = level === 1 ? { headings: new Map() as Taken["headings"] } : takenAt(graph, choices, (level - 1) as Level);
  const next: FrameChoices = { ...choices };
  const dropped: DroppedFrame[] = [];
  for (const at of [1, 2, 3, 4] as const) {
    const own = choices[at];
    if (!own || at < level) continue;
    const split = splitLevel(own, at, headings);
    if (!split.dropped.length) continue;
    next[at] = split.kept;
    dropped.push(...split.dropped);
  }
  return dropped.length ? { choices: next, dropped } : { choices, dropped };
}
