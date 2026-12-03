// The global citation detail level (spec 0009, FR-3, FR-4). `generation` grows on every level change;
// a chip opened by a click remembers the generation it was opened in, so a level change folds it back.
import { createContext } from "preact";
import type { DetailLevel } from "./settings.ts";

export interface Detail {
  level: DetailLevel;
  generation: number;
}

export const DetailContext = createContext<Detail>({ level: 1, generation: 0 });
