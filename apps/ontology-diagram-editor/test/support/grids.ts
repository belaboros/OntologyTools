// Crossing grids for tests (spec 0021): the base fixture, and the choices a user would have made in the diagram.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { FrameChoices, GridChoice, Level } from "../../src/model/index.ts";

export const G = "http://example.org/grid#";
export const [W, C, R, c1, c2, r1, r2, r3] = ["W", "C", "R", "c1", "c2", "r1", "r2", "r3"].map((k) => G + k) as [string, string, string, string, string, string, string, string];

/** The base fixture of spec 0021, with more statements at the end. */
export const gridTtl = (more = ""): string => readFileSync(path.join(import.meta.dirname, "../fixtures/grid.owl.ttl"), "utf8") + more;

/** More properties and shapes for `gridTtl`, all at level 1. */
export const VIA = `:via a owl:ObjectProperty ; rdfs:label "via" ; :level 1 .\n:hosts a owl:ObjectProperty ; rdfs:label "hosts" ; :level 1 .\n`;
export const individual = (name: string, type?: string, level: Level = 1): string => `:${name} a owl:NamedIndividual${type ? ` , :${type}` : ""} ; rdfs:label "${name}" ; :level ${level} .\n`;

export const choiceOf = (columns: string, rows: string): GridChoice => ({ columns: { class: columns }, rows: { class: rows } });

/** One grid made at `level`. */
export const gridOf = (level: Level, owner = W, columns = C, rows = R): FrameChoices => ({ [level]: { made: [], members: {}, grids: { [owner]: choiceOf(columns, rows) } } });

/** The grid of the base fixture next to other choices of the same level. */
export const withGrid = (choices: FrameChoices, level: Level, owner = W, choice: GridChoice = choiceOf(C, R)): FrameChoices => {
  const own = choices[level] ?? { made: [], members: {} };
  return { ...choices, [level]: { ...own, grids: { ...own.grids, [owner]: choice } } };
};
