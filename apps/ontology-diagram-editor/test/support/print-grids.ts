// Prints, per level, the crossing grids that the editor shows for a file and its layout files, as JSON (spec 0021):
//   node apps/ontology-diagram-editor/test/support/print-grids.ts <file.ttl>
// { "<level>": [{ owner, box, definedAt, columnClass, rowClass, columns: [{ key, box }], rows: [{ key, box }] }] },
// sorted by owner; columns and rows in the order shown. The caller names the file, so the app knows no particular
// ontology (root ADR-1022). Started as a child process by tools/ontology/acme-b-grid.test.mjs.
import fs from "node:fs";
import { levelLayout, readDocument, readFrames, type LevelFiles } from "../../src/codec/index.ts";
import { gridDefinedAt, LEVELS, visibleGraph } from "../../src/model/index.ts";
import { measureText, VARIANT_B } from "./guide.ts";

function readFiles(file: string): LevelFiles {
  const files: LevelFiles = {};
  for (const { level } of LEVELS) if (fs.existsSync(`${file}.L${level}.json`)) files[level] = fs.readFileSync(`${file}.L${level}.json`, "utf8");
  return files;
}

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error("usage: print-grids.ts <file.ttl>");
  const doc = readDocument(fs.readFileSync(file, "utf8"));
  if ("parseError" in doc) throw new Error(`${file}: ${JSON.stringify(doc.parseError)}`);
  const files = readFiles(file);
  const { choices } = readFrames(doc.graph, files);
  const printed: Record<string, unknown> = {};
  for (const { level } of LEVELS) {
    const { layout } = await levelLayout(doc.graph, level, files, { guide: VARIANT_B, measure: measureText });
    const withBox = (key: string) => ({ key, box: layout.nodes[key] });
    const grids = visibleGraph(doc.graph, level, choices).frames.frames.filter((f) => f.grid).sort((a, b) => (a.key < b.key ? -1 : 1));
    printed[level] = grids.map(({ key: owner, grid }) => ({
      owner,
      box: layout.nodes[owner],
      definedAt: gridDefinedAt(choices, owner),
      columnClass: grid!.columnClass,
      rowClass: grid!.rowClass,
      columns: grid!.columns.map(withBox),
      rows: grid!.rows.map(withBox),
    }));
  }
  console.log(JSON.stringify(printed));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
