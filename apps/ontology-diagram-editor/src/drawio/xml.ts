// A small, deterministic XML writer for draw.io's graph model (spec 0003 FR-9, ADR-1006): elements
// and attributes come out in the order given, attribute values are escaped, nothing is indented.

export interface XmlElement {
  tag: string;
  attrs?: readonly (readonly [string, string])[];
  children?: readonly XmlElement[];
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "\t": "&#9;", "\n": "&#10;", "\r": "&#13;" };

/** Escapes an attribute value; control characters XML 1.0 cannot hold are dropped. */
export function escapeAttr(value: string): string {
  let out = "";
  for (const c of value) {
    const entity = ENTITIES[c];
    if (entity) out += entity;
    else if (c.charCodeAt(0) >= 0x20) out += c;
  }
  return out;
}

/** The editor draws a label on one line (SVG collapses white space), so line breaks become spaces. */
export const labelText = (label: string): string => label.replace(/\r\n|\r|\n/g, " ");

export function writeXml(el: XmlElement): string {
  const attrs = (el.attrs ?? []).map(([name, value]) => ` ${name}="${escapeAttr(value)}"`).join("");
  const children = el.children ?? [];
  if (!children.length) return `<${el.tag}${attrs}/>`;
  return `<${el.tag}${attrs}>${children.map(writeXml).join("")}</${el.tag}>`;
}
