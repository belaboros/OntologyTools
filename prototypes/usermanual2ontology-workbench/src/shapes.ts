// Draws the boxes and arrows. Shape and color say class or instance, as in the ontology-editor.
// An extra frame says that a decision is needed, a yellow frame that this is the current proposal, "~" that it changed.
import type { Change } from "./changes.ts";
import type { LinkKind } from "./types.ts";

export interface Point { x: number; y: number }
export interface Placed extends Point { width: number; height: number }
export interface Route { labels?: Placed[]; sections?: { startPoint: Point; endPoint: Point; bendPoints?: Point[] }[] }
interface Piece { label: string; isInstance: boolean; change: Change; isCurrent: boolean; key?: string }
export interface Box extends Piece { id: string; small: string; w: number; h: number; isMissing: boolean; isOpen: boolean; state: string }
export interface Line extends Piece { id: string; from: string; to: string; kind: LinkKind; edge: string }

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
let ruler: CanvasRenderingContext2D | null;
export function width(text: string, font: string): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * 8;
  ruler.font = font;
  return ruler.measureText(text).width;
}

const hasFrame = (x: Piece): boolean => x.isCurrent || x.change !== "same";
/** The room a frame takes around a box. */
export const FRAME = (x: Piece): number => (hasFrame(x) ? 7 : 0);
const attrs = (x: Piece, what: string): string => `class="${what} ${x.isInstance ? "instance" : "class"} is-${x.change}${x.isCurrent ? " cur" : ""}"${x.key ? ` data-p="${esc(x.key)}"` : ""}`;
const pointsOf = (r: Route): Point[] => (r.sections ?? []).slice(0, 1).flatMap((s) => [s.startPoint, ...(s.bendPoints ?? []), s.endPoint]);
const pathOf = (points: Point[]): string => `M${points.map((p) => `${p.x} ${p.y}`).join("L")}`;

export function drawFrame(route: Route, line: Line): string {
  const points = pointsOf(route);
  return points.length && hasFrame(line) ? `<g ${attrs(line, "fr")} data-edge="${esc(line.edge)}"><path class="fo" d="${pathOf(points)}"/><path class="fi" d="${pathOf(points)}"/></g>` : "";
}

function drawLabel(at: Placed, line: Line): string {
  const [x, y] = [at.x + at.width / 2, at.y + 14];
  const w = width(line.label, "14px Inter, sans-serif") / 2 + 2;
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="14">${line.change === "changed" ? `<tspan class="sign">~ </tspan>` : ""}${esc(line.label)}</text>${line.change === "removed" ? `<path class="strike" d="M${x - w} ${y - 4.5}H${x + w}"/>` : ""}`;
}

export function drawLine(route: Route, line: Line): string {
  const points = pointsOf(route);
  if (points.length < 2) return "";
  const [before, end] = points.slice(-2);
  const angle = (Math.atan2(end.y - before.y, end.x - before.x) * 180) / Math.PI;
  const isType = line.kind === "is_a" && line.isInstance, isSubclass = line.kind === "is_a" && !line.isInstance;
  return `<g ${attrs(line, "ed")} data-edge="${esc(line.edge)}"><path class="grab" d="${pathOf(points)}"/><path class="ln${isType ? " type" : ""}" d="${pathOf(points)}"/><path class="head${isSubclass ? " hollow" : ""}" d="M0 0L-10 -5V5z" transform="translate(${end.x} ${end.y}) rotate(${angle})"/>${route.labels?.[0] ? drawLabel(route.labels[0], line) : ""}</g>`;
}

const CHANGE = { same: "unchanged", new: "new", changed: "changed", removed: "removed" };
export function drawBox(at: Placed, n: Box): string {
  const f = FRAME(n), radius = n.isInstance ? n.h / 2 : 2, mid = n.w / 2;
  const frame = f ? `<rect class="frame" x="${-f}" y="${-f}" width="${n.w + 2 * f}" height="${n.h + 2 * f}" rx="${radius + f - 1}"/>` : "";
  const sign = n.change === "changed" ? `<g class="badge" transform="translate(${n.w - (n.isInstance ? 8 : 1)} 1)"><circle r="9.5"/><path d="M-4.5 1.2C-3 -2.6 -1.2 -1.8 0 0S3 2.6 4.5 -1.2"/></g>` : "";
  const title = [`${n.label}: ${n.isOpen ? "concept or instance?" : n.isInstance ? "instance" : "class"}`, CHANGE[n.change], n.state].filter(Boolean).join(", ");
  const small = n.small ? `<text class="small" x="${mid}" y="38" text-anchor="middle" font-size="12">${esc(n.small)}</text>` : "";
  return `<g ${attrs(n, `nd${n.isMissing ? " missing" : ""}${n.isOpen ? " open-kind" : ""}`)}${n.isMissing || !n.key ? "" : ` data-node="${esc(n.id)}"`} transform="translate(${at.x + f} ${at.y + f})"><title>${esc(title)}</title>${frame}<rect class="box" width="${n.w}" height="${n.h}" rx="${radius}"/><text x="${mid}" y="${n.small ? 21 : 24}" text-anchor="middle" font-size="15" font-weight="600">${esc(n.label)}${n.isOpen ? " ?" : ""}</text>${small}${sign}</g>`;
}
