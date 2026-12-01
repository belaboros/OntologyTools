// Diagram styling, inlined in the <svg> so an exported SVG looks exactly like the screen (FR-24).
export const SVG_STYLE = `
.node rect { fill: #ffffff; stroke: #334155; stroke-width: 1.5; }
.node-individual rect { fill: #fef3c7; stroke: #92400e; }
.node-external rect { fill: #f8fafc; stroke: #64748b; }
.node text { font: 13px system-ui, -apple-system, "Segoe UI", sans-serif; fill: #0f172a; dominant-baseline: central; text-anchor: middle; pointer-events: none; }
.node-external text { fill: #475569; font-style: italic; }
.edge path.route { fill: none; stroke: #475569; stroke-width: 1.4; }
.edge-subclass path.route { stroke: #1e293b; }
.edge-type path.route { stroke-dasharray: 4 3; }
.edge text.edge-label { font: 11px system-ui, -apple-system, "Segoe UI", sans-serif; fill: #1e3a8a; text-anchor: middle; dominant-baseline: central; paint-order: stroke; stroke: #ffffff; stroke-width: 3px; }
.node.selected rect, .selected path.route { stroke: #2563eb; stroke-width: 2.5; }
.frame rect.frame-box { fill: #eff6ff; stroke: #3b82f6; stroke-width: 1.5; }
.frame.selected rect.frame-box { stroke: #2563eb; stroke-width: 2.5; }
.frame text { font: 13px system-ui, -apple-system, "Segoe UI", sans-serif; pointer-events: none; }
.frame text.frame-name { font-weight: 600; fill: #0f172a; }
.frame text.frame-type { font-size: 11px; fill: #475569; }
`;

export const NODE_RADIUS = { class: 0, individual: 12, external: 4 } as const;
export const EXTERNAL_DASH = "6 4";

/** Frames (spec 0006, plan 0006): corner radius and the border hit band in screen pixels. */
export const FRAME_RADIUS = 8;
export const FRAME_HIT_BAND = 10;
