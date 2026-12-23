// Picks what the picture shows, lets ELK place it, and draws it as SVG.
import { changeOfTerm, changesOf, getsMore, type Change } from "./changes.ts";
import { edgeId, type Selection } from "./select.ts";
import { drawBox, drawFrame, drawLine, FRAME, width, type Box, type Line, type Placed, type Point, type Route } from "./shapes.ts";
import { alsoOf, isLive, linkLevel, linksOf, name, optionOf, propertyLevel, propId, termLevel, wordsOf, type Model } from "./turtle.ts";
import type { Items, Link, LiveLink, Proposal, Term } from "./types.ts";

interface ElkEdge extends Route { id: string }
interface ElkResult { width: number; height: number; children: (Placed & { id: string })[]; edges: ElkEdge[] }
declare const ELK: new () => { layout(graph: unknown): Promise<ElkResult> };

export interface Scope { sel: Selection | null; cur: Proposal; show: "this" | "concepts" | "rules"; maxLevel: number }
interface Picked { ids: Set<string>; lines: Line[]; mine: Set<string>; shown: Proposal[]; removed: Map<string, Term> }

/** What the statement adds a word or a property to. */
const extras = (p: Proposal, items: Items): string[] => [...wordsOf(p, items), ...(optionOf(p, items)?.properties ?? [])].map((x) => x.of);

/** The boxes that belong to the current proposal. Without an answer: what its answers talk about and the ontology already has. */
function ownIds(cur: Proposal, items: Items, model: Model, own: Link[]): Set<string> {
  const chosen = optionOf(cur, items);
  const ends = (links: Link[]): string[] => links.flatMap((l) => [name(l.from), name(l.to)]);
  if (chosen) return new Set([...chosen.terms.map((t) => name(t.id)), ...ends(own), ...extras(cur, items).filter((id) => model.owner.has(id))]);
  return new Set(cur.options.flatMap((o) => [...o.terms.map((t) => name(t.id)), ...ends(o.links)]).filter((id) => model.owner.has(id)));
}

const typeOf = (id: string, model: Model): string => model.owner.get(name(id))?.term.type ?? "class";
function relationLabel(l: LiveLink, model: Model): string {
  const prop = model.props.get(propId(l));
  return (prop?.label ?? l.label) + (prop?.note?.inverse ? ` ⇄ ${prop.note.inverse}` : "");
}
function linkLabel(l: LiveLink, model: Model): string {
  const except = l.except?.map((x) => model.owner.get(name(x))?.term.label ?? x).join(", ");
  return { is_a: except ? `is a, except ${except}` : "is a", not_a: "is not a", relation: relationLabel(l, model) }[l.kind];
}

/** Other words for relations: how an arrow reads, and which arrows the current proposal gives another word. */
function wordsInPicture(cur: Proposal, shown: Proposal[], items: Items, model: Model) {
  const isCurLive = isLive(items[cur.key]), all = isCurLive ? [...shown, cur] : shown;
  const reworded = new Set(isCurLive ? extras(cur, items).filter((id) => model.props.has(id)) : []);
  return {
    usedIn: reworded.size ? model.live.filter((p) => p !== cur) : [],
    isReworded: (l: Link): boolean => l.kind === "relation" && reworded.has(propId(l)),
    label: (l: LiveLink): string => {
      const more = l.kind === "relation" ? alsoOf(propId(l), all, items).filter((w) => w !== model.props.get(propId(l))?.label) : [];
      return linkLabel(l, model) + (more.length ? ` (also: ${more.join(", ")})` : "");
    },
    change: (l: LiveLink, change: Change): Change => (change === "same" && l.kind === "relation" && getsMore(propId(l), all, items) ? "changed" : change),
  };
}

const edgeOfLink = (l: Link): string => edgeId({ kind: "link", from: name(l.from), link: l.kind, prop: l.kind === "relation" ? propId(l) : "", to: name(l.to) });

const termsOf = (ps: Proposal[], items: Items): string[] => ps.flatMap((p) => optionOf(p, items)?.terms ?? []).map((t) => name(t.id));
/** What the chosen level shows. "This proposal" shows every level. */
function levelFilter({ cur, show, maxLevel }: Scope, items: Items, model: Model) {
  const fits = (level: number): boolean => show === "this" || level <= maxLevel;
  return {
    isRuleOut: (id: string): boolean => show === "concepts" && typeOf(id, model) === "rule",
    term: (id: string): boolean => fits(termLevel(name(id), model, items)),
    link: (l: Link): boolean => fits(linkLevel(l, model, items)),
    removed: (t: Term): boolean => fits(t.level ?? items[cur.key].level),
  };
}
function pick(proposals: Proposal[], items: Items, model: Model, scope: Scope): Picked {
  const { cur } = scope, whole = scope.show !== "this";
  const own = isLive(items[cur.key]) ? linksOf(cur, items) : [];
  const levels = levelFilter(scope, items, model);
  const mine = new Set([...ownIds(cur, items, model, own)].filter(levels.term));
  const hidden = (id: string): boolean => !levels.term(id) || (levels.isRuleOut(id) && !mine.has(name(id)));
  const near = (l: Link): boolean => mine.has(name(l.from)) && (l.kind === "is_a" || mine.has(name(l.to)));
  const picked: Picked = { ids: new Set(mine), lines: [], mine, removed: new Map(), shown: proposals.filter((p) => p !== cur && isLive(items[p.key]) && (whole || items[p.key].st !== "EXTRACTED")) };
  const words = wordsInPicture(cur, picked.shown, items, model), isReworded = words.isReworded;
  const selected = scope.sel?.kind === "link" ? edgeId(scope.sel) : "";
  const add = (p: Proposal, isWanted: (l: Link) => boolean): void => {
    const changes = changesOf(p, items);
    const put = (l: LiveLink, change: Line["change"]): void => {
      if (!isWanted(l) || !levels.link(l) || [l.from, l.to].some(hidden)) return;
      picked.ids.add(name(l.from)); picked.ids.add(name(l.to));
      const edge = edgeOfLink(l);
      picked.lines.push({ id: `${p.key}/${change}/${l.at}`, from: name(l.from), to: name(l.to), label: words.label(l), kind: l.kind, isInstance: typeOf(l.from, model) !== "class", change: words.change(l, change), isCurrent: scope.sel ? edge === selected : p === cur || isReworded(l), key: p.key, edge });
    };
    linksOf(p, items).forEach((l) => put(l, changes.link(l)));
    changes.removedLinks.forEach((l) => put(l, "removed"));
    for (const t of changes.removedTerms) if (!model.owner.has(name(t.id))) picked.removed.set(name(t.id), t);
  };
  for (const p of picked.shown) add(p, whole ? () => true : near);
  if (whole) termsOf(picked.shown, items).filter((id) => !hidden(id)).forEach((id) => picked.ids.add(id));
  // Another word for a relation: show where the ontology uses that relation.
  for (const p of whole ? [] : words.usedIn) add(p, isReworded);
  if (isLive(items[cur.key])) {
    add(cur, () => true);
    picked.shown.push(cur);
    for (const t of changesOf(cur, items).removedTerms) if (levels.removed(t)) picked.ids.add(name(t.id));
  }
  return picked;
}

const alsoText = (id: string, term: Term | undefined, shown: Proposal[], items: Items): string => {
  const more = [...new Set([...(term?.altLabels ?? []), ...alsoOf(id, shown, items)])].filter((w) => w !== term?.label);
  return more.length ? `also: ${more.join(", ")}` : "";
};
const YES: Record<string, string> = { true: "yes", false: "no" };
const propertyText = (id: string, shown: Proposal[], items: Items, isShown: (id: string) => boolean): string => shown.flatMap((p) => optionOf(p, items)?.properties ?? []).filter((x) => x.of === id && isShown(x.id))
  .map((x) => `${x.label}${x.value ? `: ${YES[x.value] ?? x.value}${x.unit && ` ${x.unit}`}` : x.unit && ` (${x.unit})`}`).join(", ");
function boxes(picked: Picked, items: Items, model: Model, { cur, sel, show, maxLevel }: Scope): Box[] {
  const isShown = (id: string): boolean => show === "this" || propertyLevel(id, model, items) <= maxLevel;
  const own = new Map((optionOf(cur, items)?.terms ?? []).map((t) => [name(t.id), t]));
  const isCurrent = (id: string): boolean => (sel ? sel.kind === "term" && sel.id === id : picked.mine.has(id));
  return [...picked.ids].map((id) => {
    const owned = model.owner.get(id), removed = owned ? undefined : picked.removed.get(id);
    const term = owned?.term ?? removed ?? own.get(id);
    const [label, also, state] = [term?.label ?? id, alsoText(id, term, picked.shown, items), owned ? items[owned.proposal.key].st : ""];
    const small = [also, propertyText(id, picked.shown, items, isShown), ["DEPRECATED", "RETIRED"].includes(state) ? state : ""].filter(Boolean).join(", ");
    const w = Math.max(width(label, "600 15px Inter, sans-serif"), width(small, "12px Inter, sans-serif")) + 32;
    const change = removed ? "removed" : changeOfTerm(id, picked.shown, items, model);
    return { id, label, small, w, h: small ? 48 : 38, isInstance: ["individual", "rule"].includes(term?.type ?? "class"), isOpen: term?.type === "open", isMissing: !term, change, isCurrent: isCurrent(id), state, key: owned?.proposal.key };
  });
}

interface View { x: number; y: number; w: number; h: number }
const box4 = (v: View): string => `${v.x} ${v.y} ${v.w} ${v.h}`;

/** Where the picture was, so a click in it does not move it away. */
let last: { scope: string; view: View | null; centres: Map<string, Point> } = { scope: "", view: null, centres: new Map() };
/** The old view, moved with the element that the person looks at. */
function keptView(scope: string, centres: Map<string, Point>, anchor: string): View | undefined {
  if (last.scope !== scope || !last.view) return undefined;
  const [was, is] = [last.centres.get(anchor), centres.get(anchor)];
  return was && is ? { ...last.view, x: last.view.x + is.x - was.x, y: last.view.y + is.y - was.y } : last.view;
}

/** Wheel or buttons zoom, dragging moves. A big picture opens at a readable size around the current proposal. */
function setupZoom(el: HTMLElement, full: View, centre: Point | undefined, kept: View | undefined): void {
  const svg = el.querySelector("svg")!;
  const size = svg.getBoundingClientRect();
  let v = { ...full };
  const show = (): void => { svg.setAttribute("viewBox", box4(v)); last.view = v; };
  const zoom = (k: number, at: Point = { x: v.x + v.w / 2, y: v.y + v.h / 2 }): void => {
    v = { x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k, w: v.w * k, h: v.h * k }; show();
  };
  const toGraph = (e: MouseEvent): Point => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return { x: p.x, y: p.y }; };
  if (kept) { v = kept; show(); }
  else if (centre && Math.min(size.width / full.w, size.height / full.h) < 0.6) { v = { x: centre.x - size.width / 1.7, y: centre.y - size.height / 1.7, w: size.width / 0.85, h: size.height / 0.85 }; show(); }
  svg.addEventListener("wheel", (e) => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) / 300), toGraph(e)); }, { passive: false });
  let start: { x: number; y: number; view: View; moved: boolean } | undefined;
  svg.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY, view: { ...v }, moved: false }; });
  svg.addEventListener("pointermove", (e) => {
    if (!start || !e.buttons) return;
    const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
    if (!start.moved && Math.hypot(dx, dy) < 5) return;
    if (!start.moved) svg.setPointerCapture(e.pointerId);
    start.moved = true;
    const k = 1 / svg.getScreenCTM()!.a;
    v = { ...start.view, x: start.view.x - dx * k, y: start.view.y - dy * k }; show();
  });
  svg.addEventListener("click", (e) => { if (start?.moved) e.stopPropagation(); start = undefined; }, true);
  for (const b of el.querySelectorAll<HTMLElement>("[data-zoom]")) b.addEventListener("click", () => { if (b.dataset.zoom === "fit") { v = { ...full }; show(); last.view = null; } else zoom(Number(b.dataset.zoom)); });
}

const LEGEND = `<p class="legend"><span><i class="now"></i>selected</span><span><i></i>needs a decision</span><span><b>~</b>changed</span></p>`;
const ZOOM = `<div class="zoom"><button data-zoom="1.3" aria-label="Zoom out">−</button><button data-zoom="0.77" aria-label="Zoom in">+</button><button data-zoom="fit">Fit</button></div>`;

let turn = 0;
export async function draw(el: HTMLElement, proposals: Proposal[], items: Items, model: Model, scope: Scope): Promise<void> {
  const mineTurn = ++turn;
  const picked = pick(proposals, items, model, scope);
  if (!picked.ids.size) { el.innerHTML = `<p class="empty">There is nothing to show at this level.</p>`; return; }
  const nodes = boxes(picked, items, model, scope);
  const wide = el.clientWidth > el.clientHeight * 1.7;
  const placed = await new ELK().layout({
    id: "root",
    layoutOptions: { "elk.algorithm": "layered", "elk.direction": wide || scope.show !== "this" ? "RIGHT" : "DOWN", "elk.spacing.nodeNode": "28", "elk.spacing.edgeLabel": "11", "elk.spacing.edgeEdge": "16", "elk.spacing.edgeNode": "18", "elk.layered.spacing.nodeNodeBetweenLayers": "46", "elk.layered.spacing.edgeEdgeBetweenLayers": "16", "elk.layered.spacing.edgeNodeBetweenLayers": "18", "elk.padding": "[top=14,left=14,bottom=14,right=14]" },
    children: nodes.map((n) => ({ id: n.id, width: n.w + 2 * FRAME(n), height: n.h + 2 * FRAME(n) })),
    edges: picked.lines.map((l) => ({ id: l.id, sources: [l.from], targets: [l.to], labels: [{ text: l.label, width: width(l.label, "14px Inter, sans-serif") + (l.change === "changed" ? 24 : 10), height: 20 }] })),
  });
  if (mineTurn !== turn) return;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lineOf = new Map(picked.lines.map((l) => [l.id, l]));
  const [w, h] = [Math.max(placed.width, 360), Math.max(placed.height, 200)];
  const full: View = { x: (placed.width - w) / 2, y: (placed.height - h) / 2, w, h };
  const each = (f: (route: Route, line: Line) => string): string => placed.edges.map((e) => f(e, lineOf.get(e.id)!)).join("");
  el.innerHTML = `<svg viewBox="${box4(full)}" role="img" aria-label="Graph of the ontology, the selection in yellow">${each(drawFrame)}${each(drawLine)}${placed.children.map((c) => drawBox(c, byId.get(c.id)!)).join("")}</svg>${LEGEND}${ZOOM}`;
  const centre = placed.children.find((c) => picked.mine.has(c.id));
  const centres = new Map(placed.children.map((c) => [c.id, { x: c.x + c.width / 2, y: c.y + c.height / 2 }]));
  const key = `${scope.cur.key}/${scope.show}/${scope.maxLevel}`, kept = keptView(key, centres, scope.sel?.kind === "term" ? scope.sel.id : scope.sel?.from ?? "");
  last = { scope: key, view: kept ?? null, centres };
  setupZoom(el, full, centre && { x: centre.x + centre.width / 2, y: centre.y + centre.height / 2 }, kept);
}
