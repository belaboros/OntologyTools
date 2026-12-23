// Reads an ontology with its layout files, for the scripts that print what the editor shows.
import fs from "node:fs";
import { readDocument, type LevelFiles } from "../../src/codec/index.ts";
import { LEVELS, type DiagramGraph } from "../../src/model/index.ts";

export function readWithLayouts(file: string): { graph: DiagramGraph; files: LevelFiles } {
  const doc = readDocument(fs.readFileSync(file, "utf8"));
  if ("parseError" in doc) throw new Error(`${file}: ${JSON.stringify(doc.parseError)}`);
  const files: LevelFiles = {};
  for (const { level } of LEVELS) if (fs.existsSync(`${file}.L${level}.json`)) files[level] = fs.readFileSync(`${file}.L${level}.json`, "utf8");
  return { graph: doc.graph, files };
}
