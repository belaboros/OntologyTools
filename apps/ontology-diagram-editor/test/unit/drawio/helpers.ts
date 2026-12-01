// Reads draw.io graph-model XML back into plain values for the spec 0003 tests.
export interface Vertex {
  id: string;
  data: Record<string, string>;
  style: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Connector {
  id: string;
  data: Record<string, string>;
  style: Record<string, string>;
  source: string;
  target: string;
  points: [number, number][];
  label?: { value: string; style: string; dx: number; dy: number };
}

export interface Model {
  vertices: Vertex[];
  connectors: Connector[];
  order: string[];
}

const num = (el: Element | null | undefined, name: string) => Number(el?.getAttribute(name) ?? 0);

function data(obj: Element): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of Array.from(obj.attributes)) if (a.name !== "id") out[a.name] = a.value;
  return out;
}

export function styleMap(style: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of style.split(";").filter(Boolean)) {
    const i = part.indexOf("=");
    out[i < 0 ? part : part.slice(0, i)] = i < 0 ? "" : part.slice(i + 1);
  }
  return out;
}

function connector(obj: Element, cell: Element, labels: Element[]): Connector {
  const geometry = cell.querySelector("mxGeometry");
  const points = Array.from(geometry?.querySelectorAll('Array[as="points"] > mxPoint') ?? []).map((p) => [num(p, "x"), num(p, "y")] as [number, number]);
  const labelCell = labels.find((l) => l.getAttribute("parent") === obj.getAttribute("id"));
  const offset = labelCell?.querySelector('mxPoint[as="offset"]');
  const c: Connector = { id: obj.getAttribute("id")!, data: data(obj), style: styleMap(cell.getAttribute("style") ?? ""), source: cell.getAttribute("source")!, target: cell.getAttribute("target")!, points };
  if (labelCell) c.label = { value: labelCell.getAttribute("value") ?? "", style: labelCell.getAttribute("style") ?? "", dx: num(offset, "x"), dy: num(offset, "y") };
  return c;
}

export function readModel(xml: string): Model {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("not XML");
  const root = doc.querySelector("mxGraphModel > root")!;
  const labels = Array.from(root.children).filter((el) => el.tagName === "mxCell" && el.getAttribute("parent")?.startsWith("e"));
  const model: Model = { vertices: [], connectors: [], order: [] };
  for (const obj of Array.from(root.children).filter((el) => el.tagName === "object")) {
    const cell = obj.querySelector("mxCell")!;
    model.order.push(obj.getAttribute("id")!);
    if (cell.getAttribute("vertex") === "1") {
      const g = cell.querySelector("mxGeometry");
      model.vertices.push({ id: obj.getAttribute("id")!, data: data(obj), style: cell.getAttribute("style") ?? "", x: num(g, "x"), y: num(g, "y"), w: num(g, "width"), h: num(g, "height") });
    } else model.connectors.push(connector(obj, cell, labels));
  }
  return model;
}

/** The text lines of a cell value: the spans of a two-line HTML value (spec 0007 FR-9), or the plain text. */
export function valueLines(value: string): string[] {
  if (!value.includes("<span")) return [value];
  const doc = new DOMParser().parseFromString(`<div>${value}</div>`, "text/html");
  return [...doc.querySelectorAll("span")].map((s) => s.textContent ?? "");
}
