// A complete, valid guide as plain data, for schema and loader tests.
export const font = (size: number) => ({ family: "Menlo, monospace", size, weight: 600, color: "#1b2330" });
const labelFont = (size: number) => ({ family: "Menlo, monospace", size, weight: 600 });
const node = (outline: object, lines: number) => ({
  outline,
  fill: "#eef0f3",
  stroke: { color: "#8a94a3", width: 1.5, dash: "none" },
  size: { minWidth: 150, height: 50, paddingX: 12 },
  text: Array.from({ length: lines }, (_, i) => font(13 - i * 2)),
});
const bar = (fill: string, fillOpacity: number) => ({ fill, fillOpacity, stroke: { color: "#0e7490", width: 1.5, dash: "none" }, cornerRadius: 4, text: font(13) });
const kind = (arrowhead: string, dash = "none") => ({ arrowhead, arrowSize: 9, dash });

export function minimalGuide(): Record<string, unknown> {
  return {
    version: 1,
    name: "test",
    shapes: {
      class: node({ kind: "rect", cornerRadius: 2 }, 2),
      individual: { ...node({ kind: "pill" }, 2), fill: "#ddf1f6", stroke: { color: "#0e7490", width: 1.5, dash: "none" } },
      external: { ...node({ kind: "rect", cornerRadius: 4 }, 1), stroke: { color: "#8a94a3", width: 1.5, dash: "5 4" } },
      frame: {
        outline: { kind: "rect", cornerRadius: 6 },
        padding: 16,
        label: { position: "bottom-left", inset: 14, band: 40, margin: 24 },
        emptySize: { width: 160, height: 96 },
        text: [labelFont(13), labelFont(11)],
        class: { fill: "#f6f7f9", stroke: { color: "#8a94a3", width: 1.6, dash: "none" }, textColors: ["#5a6574", "#5a6574"] },
        individual: { fill: "#f2fafc", stroke: { color: "#0e7490", width: 1.6, dash: "none" }, textColors: ["#0e7490", "#5a6574"] },
        external: { fill: "#ffffff", stroke: { color: "#8a94a3", width: 1.6, dash: "5 4" }, textColors: ["#1b2330", "#5a6574"] },
      },
      grid: {
        axis: { band: 22, text: font(11) },
        heading: { paddingY: 6, gap: 8 },
        gap: 16,
        cell: { width: 110, height: 56 },
        name: { paddingX: 12, paddingY: 10 },
        column: bar("#ddf1f6", 1),
        row: bar("#a5d8e4", 0.75),
        dot: { radius: 7, fill: "#0e7490", stroke: { color: "#fff", width: 2, dash: "none" } },
      },
    },
    lines: {
      lineShape: "straight",
      width: 1.6,
      label: { family: "Menlo, monospace", size: 11.5, weight: 400, halo: { color: "#fff", width: 4 } },
      kinds: {
        subclass: kind("hollow-triangle"),
        property: kind("triangle"),
        some: kind("triangle"),
        only: kind("triangle"),
        type: kind("triangle", "4 3"),
        assertion: kind("open"),
        value: kind("none"),
      },
    },
    spacing: { nodeNode: 40, betweenLayers: 60, edgeNode: 20, edgeEdge: 12, laneStep: 12, loopGap: 24, grid: 10 },
    canvas: {
      grid: { minor: "#ececec", major: "#dcdcdc" },
      selection: { color: "#2563eb", width: 2.5, handleFill: "#ffffff" },
      rubberband: "#3399ff",
      alignmentGuide: "#0d6efd",
    },
  };
}
