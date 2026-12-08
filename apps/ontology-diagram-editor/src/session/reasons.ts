// Why the details panel does not offer something: shared by the frame and the grid section.
import { frameOf, type Level } from "../model/index.ts";
import { barName, levelName } from "./banners.ts";
import { takenHere } from "./choose.ts";
import { ALL_LEVELS, visibleAt, type SessionState } from "./state.ts";

export interface Offer {
  enabled: boolean;
  reason?: string;
}

export const offer = (reason: string | undefined): Offer => (reason === undefined ? { enabled: true } : { enabled: false, reason });

/** Nothing if the entry can be changed at the shown level, else the sentence that says where it is defined. */
export const definedElsewhere = (state: SessionState, at: Level | undefined): string | undefined =>
  at !== undefined && at < state.level ? `Defined at ${levelName(at)}.` : undefined;

/** Says of which grid the shape is a heading (spec 0022 FR-6), or a bar, at the shown level or only at a more detailed one (spec 0021 FR-12). */
export function arrangedReason(state: SessionState, key: string, label: (key: string) => string): string | undefined {
  const taken = takenHere(state);
  const heading = taken?.headings.get(key);
  if (heading) return `A heading of the grid ${label(heading.grid)}.`;
  const claim = taken?.claims.get(key);
  if (!claim) return undefined;
  const first = ALL_LEVELS.find((level) => level >= state.level && frameOf(visibleAt(state, level).frames, claim.grid)?.members.includes(key));
  const what = `${barName(claim.direction)} of the grid ${label(claim.grid)}`;
  const from = first === undefined || first === state.level ? "" : ` from ${levelName(first)} on`;
  return `${what.charAt(0).toUpperCase()}${what.slice(1)}${from}.`;
}
