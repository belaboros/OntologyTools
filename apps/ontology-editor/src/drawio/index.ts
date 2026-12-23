// Public entry point of drawio-export: turns visible shapes and edges with their layout into
// draw.io graph-model XML (spec 0003, ADR-1006), frames and grids as containers (spec 0006, spec 0021), in the design
// guide's look (spec 0007 FR-9).
export { toDrawio, toDrawioXml, type DrawioPart, type DrawioResult } from "./convert.ts";
export { axisStyle, barStyle, cellValue, dashKeys, dotStyle, edgeLabelStyle, edgeStyle, fontKeys, frameStyle, outlineKeys, vertexStyle, type ExitEntry } from "./styles.ts";
