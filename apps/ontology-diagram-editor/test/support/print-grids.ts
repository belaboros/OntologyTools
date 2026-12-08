// Prints, per level, the crossing grids that the editor shows for a file and its layout files, as JSON (spec 0021):
//   node apps/ontology-diagram-editor/test/support/print-grids.ts <file.ttl>
// { "<level>": [{ owner, box, definedAt, columnClass, rowClass, columns: [{ key, box }], rows: [{ key, box }] }] },
// sorted by owner; columns and rows in the order shown. A grid with class shapes also has
// headings: { columns: { key, box }, rows: { key, box } } (spec 0022). The caller names the file, so the app knows no particular
// ontology (root ADR-1022). Started as a child process by tools/ontology/acme-b-grid.test.mjs.
import { levelLayout, readFrames } from "../../src/codec/index.ts";
import { gridDefinedAt, LEVELS, visibleGraph } from "../../src/model/index.ts";
import { measureText, VARIANT_B } from "./guide.ts";
import { readWithLayouts } from "./print-input.ts";

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error("usage: print-grids.ts <file.ttl>");
  const { graph, files } = readWithLayouts(file);
  const { choices } = readFrames(graph, files);
  const printed: Record<string, unknown> = {};
  for (const { level } of LEVELS) {
    const { layout } = await levelLayout(graph, level, files, { guide: VARIANT_B, measure: measureText });
    const withBox = (key: string) => ({ key, box: layout.nodes[key] });
    const grids = visibleGraph(graph, level, choices).frames.frames.filter((f) => f.grid).sort((a, b) => (a.key < b.key ? -1 : 1));
    printed[level] = grids.map(({ key: owner, grid }) => ({
      owner,
      box: layout.nodes[owner],
      definedAt: gridDefinedAt(choices, owner),
      columnClass: grid!.columnClass,
      rowClass: grid!.rowClass,
      columns: grid!.columns.map(withBox),
      rows: grid!.rows.map(withBox),
      ...(grid!.classShapes && { headings: { columns: withBox(grid!.columnClass), rows: withBox(grid!.rowClass) } }),
    }));
  }
  console.log(JSON.stringify(printed));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
