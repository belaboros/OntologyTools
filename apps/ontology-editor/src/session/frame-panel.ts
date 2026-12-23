// What the "Frame" section of the details panel shows for one selected shape (spec 0019 FR-1 - FR-5,
// FR-7): whether it can be converted, and for a frame every shape with a link to it, its relations in
// words, whether it is inside, and why its checkbox is disabled. A grid, its bars and its headings are no frames
// (spec 0021 FR-12, spec 0022 FR-6). The panel only draws this.
import { definedAt, frameOf, linksAt } from "../model/index.ts";
import { obstacleTo } from "./frames.ts";
import { arrangedReason, definedElsewhere, offer, type Offer } from "./reasons.ts";
import { relationsOf } from "./relations.ts";
import { selectedNodeKeys } from "./selection.ts";
import { visibleAt, type SessionState } from "./state.ts";

export interface FramePanelMember {
  key: string;
  label: string;
  /** Relations to the owner, from the owner's point of view; hidden as arrows while inside. */
  relations: string[];
  inside: boolean;
  enabled: boolean;
  reason?: string;
}

export interface FramePanel {
  key: string;
  isFrame: boolean;
  convert: Offer;
  /** Every shape with a link to the owner, by label; empty unless `isFrame`. */
  members: FramePanelMember[];
}

export function framePanel(state: SessionState): FramePanel | undefined {
  const [key, ...more] = selectedNodeKeys(state.selection);
  if (!state.graph || key === undefined || more.length) return undefined;
  const { nodes, edges } = linksAt(state.graph, state.level);
  const labels = new Map(nodes.map((n) => [n.key, n.label]));
  if (!labels.has(key)) return undefined;
  const label = (k: string) => labels.get(k) ?? k;
  const relations = relationsOf(edges, key);
  const tree = visibleAt(state).frames;
  const frame = frameOf(tree, key);
  if (!frame || frame.grid) {
    const reason = frame ? `${label(key)} is a grid.` : arrangedReason(state, key, label);
    return { key, isFrame: false, convert: offer(reason ?? (relations.size ? undefined : `No other shape has a link to ${label(key)} at this level.`)), members: [] };
  }
  const blocked = (member: string): string | undefined => {
    const obstacle = obstacleTo(tree, key, member);
    if (obstacle?.kind === "contains") return "Contains this frame.";
    const arranged = arrangedReason(state, member, label);
    if (arranged) return arranged;
    if (obstacle) return `In the frame ${label(obstacle.owner)}.`;
    return tree.parent.get(member) === key ? definedElsewhere(state, definedAt(state.frames, key, member)) : undefined;
  };
  const members = [...relations].map(([member, words]): FramePanelMember => ({
    key: member,
    label: label(member),
    relations: words,
    inside: tree.parent.get(member) === key,
    ...offer(blocked(member)),
  }));
  members.sort((a, b) => a.label.localeCompare(b.label, "en") || (a.key < b.key ? -1 : 1));
  return { key, isFrame: true, convert: offer(definedElsewhere(state, definedAt(state.frames, key))), members };
}
