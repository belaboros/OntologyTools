// The picker's list (FR-1): .ttl files under the start folder, relative paths, sorted. Hidden folders and
// node_modules are skipped; depth and count are bounded.
import { readdir } from "node:fs/promises";
import path from "node:path";

const MAX_DEPTH = 6;
const MAX_FILES = 2000;

export async function listTurtleFiles(root: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > MAX_DEPTH || found.length >= MAX_FILES) return;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full, depth + 1);
      else if (entry.isFile() && entry.name.endsWith(".ttl")) found.push(path.relative(root, full).split(path.sep).join("/"));
    }
  };
  await walk(root, 0);
  return found.sort();
}
