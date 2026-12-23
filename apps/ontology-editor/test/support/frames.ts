// Gives a test graph its frames (spec 0019): what the user would have chosen in the diagram.
import type { Box, FrameChoices, Level } from "../../src/model/index.ts";
import { serializeLayout } from "../../src/codec/index.ts";

/** Frames made at `level`, with their members: `choicesOf(2, { A: ["B"] })`. */
export const choicesOf = (level: Level, members: Record<string, string[]>): FrameChoices => ({
  [level]: { made: Object.keys(members).sort(), members: Object.fromEntries(Object.entries(members).filter(([, list]) => list.length).map(([owner, list]) => [owner, [...list].sort()])) },
});

const NS = "http://analytical.platform.acme.org#";
const keys = (...names: string[]) => names.map((n) => NS + n);

/** The two frames of acme-v5.owl.ttl at level 2. */
export const V5_FRAMES: FrameChoices = choicesOf(2, {
  [`${NS}Environment`]: keys("LAB", "DEV", "ACC", "PRD"),
  [`${NS}Productionization`]: keys("LAB_to_DEV", "DEV_to_ACC", "ACC_to_PRD"),
});

/** A level 2 file of acme-v5 that only makes the two frames; every other shape is placed as new. */
export function v5Level2File(): string {
  const box = (x: number): Box => ({ x, y: 0, w: 200, h: 120 });
  const frames = V5_FRAMES[2]!;
  return serializeLayout({ nodes: Object.fromEntries(frames.made.map((k, i) => [k, box(i * 1000)])), edges: {}, frames: frames.made }, frames);
}

