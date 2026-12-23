// The diagram pane as DiagramEditor draws it (spec 0025): how tests in jsdom find and press its parts.
import { fireEvent } from "@testing-library/preact";
import type { Point } from "../../src/model/index.ts";

export const CANVAS = "svg.diagram-editor";

export const canvasOf = (container: Element) => container.querySelector<SVGSVGElement>(CANVAS)!;
export const idsOf = (els: Iterable<Element>) => [...els].map((el) => el.getAttribute("data-id")!);

const byId = (container: ParentNode, selector: string, id: string) => [...container.querySelectorAll(selector)].find((g) => g.getAttribute("data-id") === id);

/** The group of a shape, frame, grid, bar or heading; undefined if it is not drawn. */
export const shapeOf = (container: ParentNode, id: string) => byId(container, "g.shape", id);
export const arrowOf = (container: ParentNode, id: string) => byId(container, "g.edge", id)!;
export const routeOf = (container: ParentNode, id: string) => arrowOf(container, id).querySelector("path.route")!;
/** The box or pill a shape is drawn with. */
export const outlineOf = (container: ParentNode, id: string) => shapeOf(container, id)!.querySelector("rect")!;
export const pathThrough = (points: readonly Point[]) => `M${points.map(([x, y]) => `${x} ${y}`).join(" L")}`;

export const selectedIds = (container: ParentNode) => [...container.querySelectorAll(".selection-outline")].map((el) => el.closest("[data-id]")!.getAttribute("data-id")!);

/** Where a shape is drawn, to compare it before and after an edit. */
export const placeOf = (container: ParentNode, id: string) => ["x", "y"].map((name) => outlineOf(container, id).getAttribute(name)).join(" ");

const at = ([clientX, clientY]: Point, more: object = {}) => ({ button: 0, clientX, clientY, pointerId: 1, ...more });

export function click(el: Element, more: object = {}) {
  fireEvent.pointerDown(el, at([10, 10], more));
  fireEvent.pointerUp(window, at([10, 10], more));
}

/** Drags in screen pixels. `more` holds the modifier keys; with Alt nothing snaps. */
export function drag(el: Element, dx: number, dy: number, more: object = {}) {
  fireEvent.pointerDown(el, at([100, 100]));
  fireEvent.pointerMove(window, at([100 + dx, 100 + dy], more));
  fireEvent.pointerUp(window, at([100 + dx, 100 + dy], more));
}
