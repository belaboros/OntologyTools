// What the "Frame" section of the details panel shows for one selected shape (spec 0019 FR-1 - FR-5,
// FR-7): whether it can be converted, and for a frame every shape with a link to it, its relations in
// words, whether it is inside, and why its checkbox is disabled. The panel only draws this.
import { definedAt, frameOf, linksAt, type DiagramEdge, type Level } from "../model/index.ts";
import { levelName } from "./banners.ts";
import { obstacleTo } from "./frames.ts";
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
  convert: { enabled: boolean; reason?: string };
  /** Every shape with a link to the owner, by label; empty unless `isFrame`. */
  members: FramePanelMember[];
}

/** An edge between the owner and another shape, in words from the owner's point of view. */
function relation(edge: DiagramEdge, owner: string): string {
  const outgoing = edge.source === owner;
  if (edge.kind === "subclass") return outgoing ? "superclass" : "subclass";
  if (edge.kind === "type") return outgoing ? "type" : "instance";
  return outgoing ? `${edge.label} →` : `← ${edge.label}`;
}

/** The relations of `key` at the shown level, per other shape; drawn or hidden by a frame. */
function relationsOf(edges: readonly DiagramEdge[], key: string): Map<string, string[]> {
  const relations = new Map<string, string[]>();
  for (const e of edges) {
    const other = e.source === key ? e.target : e.target === key ? e.source : undefined;
    if (other === undefined || other === key) continue;
    relations.set(other, [...(relations.get(other) ?? []), relation(e, key)]);
  }
  return relations;
}

/** Nothing if the entry can be changed at the shown level, else the sentence that says where it is defined. */
const definedElsewhere = (state: SessionState, at: Level | undefined): string | undefined =>
  at !== undefined && at < state.level ? `Defined at ${levelName(at)}.` : undefined;

const offer = (reason: string | undefined) => (reason === undefined ? { enabled: true } : { enabled: false, reason });

export function framePanel(state: SessionState): FramePanel | undefined {
  const [key, ...more] = selectedNodeKeys(state.selection);
  if (!state.graph || key === undefined || more.length) return undefined;
  const { nodes, edges } = linksAt(state.graph, state.level);
  const labels = new Map(nodes.map((n) => [n.key, n.label]));
  if (!labels.has(key)) return undefined;
  const relations = relationsOf(edges, key);
  const tree = visibleAt(state).frames;
  if (!frameOf(tree, key)) {
    const reason = relations.size ? undefined : `No other shape has a link to ${labels.get(key)} at this level.`;
    return { key, isFrame: false, convert: offer(reason), members: [] };
  }
  const blocked = (member: string): string | undefined => {
    const obstacle = obstacleTo(tree, key, member);
    if (obstacle) return obstacle.kind === "contains" ? "Contains this frame." : `In the frame ${labels.get(obstacle.owner)}.`;
    return tree.parent.get(member) === key ? definedElsewhere(state, definedAt(state.frames, key, member)) : undefined;
  };
  const members = [...relations].map(([member, words]): FramePanelMember => ({
    key: member,
    label: labels.get(member) ?? member,
    relations: words,
    inside: tree.parent.get(member) === key,
    ...offer(blocked(member)),
  }));
  members.sort((a, b) => a.label.localeCompare(b.label, "en") || (a.key < b.key ? -1 : 1));
  return { key, isFrame: true, convert: offer(definedElsewhere(state, definedAt(state.frames, key))), members };
}
