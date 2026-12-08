// Prints, per level, the box of everything the editor draws for a file and its layout files, as JSON (spec 0022):
//   node apps/ontology-diagram-editor/test/support/print-boxes.ts <file.ttl>
// { "<level>": [{ key, kind: "shape" | "frame" | "grid" | "bar", parent, box }] }, sorted by key. A heading of a grid
// has the kind "bar", too; `parent` is the frame or grid around it, if there is one. Started as a child process by
// tools/ontology/acme-b-grid.test.mjs.
import { levelLayout, readFrames } from "../../src/codec/index.ts";
import { boxKinds, LEVELS, visibleGraph } from "../../src/model/index.ts";
import { measureText, VARIANT_B } from "./guide.ts";
import { readWithLayouts } from "./print-input.ts";

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error("usage: print-boxes.ts <file.ttl>");
  const { graph, files } = readWithLayouts(file);
  const { choices } = readFrames(graph, files);
  const printed: Record<string, unknown> = {};
  for (const { level } of LEVELS) {
    const { layout } = await levelLayout(graph, level, files, { guide: VARIANT_B, measure: measureText });
    const { parent } = visibleGraph(graph, level, choices).frames;
    const kinds = boxKinds(layout);
    printed[level] = Object.keys(layout.nodes)
      .sort()
      .map((key) => ({ key, kind: kinds.get(key), parent: parent.get(key), box: layout.nodes[key] }));
  }
  console.log(JSON.stringify(printed));
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
