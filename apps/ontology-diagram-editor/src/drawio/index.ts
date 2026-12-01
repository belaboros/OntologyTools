// Public entry point of drawio-export: turns visible shapes and edges with their layout into
// draw.io graph-model XML (spec 0003, ADR-0006), frames as containers (spec 0006).
export { toDrawio, toDrawioXml, type DrawioPart, type DrawioResult } from "./convert.ts";
export { DRAWIO_STYLES, EDGE_LABEL_STYLE, edgeStyle, FRAME_STYLE, vertexStyle, type ExitEntry } from "./styles.ts";
