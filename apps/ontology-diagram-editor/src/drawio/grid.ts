// What a copied crossing grid holds inside its container (spec 0021 FR-17): the names of the two classes as
// text cells, and the dots as small circles with the IRIs of their links' properties. It also says where the
// name of each bar stands; the bars themselves are written like every other shape.
import type { BarKind, DesignGuide } from "../guide/index.ts";
import { crossingCentre, type GridAreas } from "../layout/index.ts";
import type { Box, GridPart, Layout } from "../model/index.ts";
import { axisStyle, dotStyle } from "./styles.ts";
import { labelText, type XmlElement } from "./xml.ts";

/** How a bar is drawn: its direction, and the part of its box where its name is centred. */
export interface Bar {
  kind: BarKind;
  name: Box;
}

/** A copied grid with everything its cells need. */
export interface CopiedGrid {
  id: string;
  box: Box;
  grid: GridPart;
  areas: GridAreas;
}

export function barsOf({ grid, areas }: CopiedGrid): Map<string, Bar> {
  const along = (keys: readonly string[], kind: BarKind) => keys.flatMap((key) => (areas.names[key] ? [[key, { kind, name: areas.names[key] }] as const] : []));
  return new Map([...along(grid.columns, "column"), ...along(grid.rows, "row")]);
}

/** The geometry of a box inside the container `outer`. */
const geometryIn = (outer: Box, { x, y, w, h }: Box): XmlElement => ({
  tag: "mxGeometry",
  attrs: [["x", String(x - outer.x)], ["y", String(y - outer.y)], ["width", String(w)], ["height", String(h)], ["as", "geometry"]],
});

/** The names of the column class and the row class, which carry no data. */
export function axisCells({ id, box, grid, areas }: CopiedGrid, label: (key: string) => string, guide: DesignGuide): XmlElement[] {
  const cell = (axis: "columns" | "rows", cls: string): XmlElement => ({
    tag: "mxCell",
    attrs: [["id", `${id}-${axis}`], ["value", labelText(label(cls))], ["style", axisStyle(guide, axis)], ["vertex", "1"], ["connectable", "0"], ["parent", id]],
    children: [geometryIn(box, areas.axes[axis])],
  });
  return [cell("columns", grid.columnClass), cell("rows", grid.rowClass)];
}

export function dotCells({ id, box, grid }: CopiedGrid, layout: Layout, guide: DesignGuide): XmlElement[] {
  const { radius } = guide.shapes.grid.dot;
  return grid.crossings.flatMap(({ column, row, links }, i): XmlElement[] => {
    const [across, down] = [layout.nodes[row], layout.nodes[column]];
    if (!across || !down) return [];
    const [x, y] = crossingCentre(down, across);
    const properties = [...new Set(links.map((e) => e.predicate))].sort().join(" ");
    const cell: XmlElement = { tag: "mxCell", attrs: [["style", dotStyle(guide)], ["vertex", "1"], ["parent", id]], children: [geometryIn(box, { x: x - radius, y: y - radius, w: 2 * radius, h: 2 * radius })] };
    return [{ tag: "object", attrs: [["id", `${id}-dot${i + 1}`], ["label", ""], ["iri", properties], ["kind", "crossing"]], children: [cell] }];
  });
}
