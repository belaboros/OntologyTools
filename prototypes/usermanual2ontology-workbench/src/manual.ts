// Splits a Markdown manual into numbered blocks. Claude cites a block number with each quote, so code
// can check the quote and the screen can highlight it.
import type { Block, BlockType, Manual } from "./types.ts";

const plain = (text: string): string => text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^_(.+)_$/, "$1").replace(/\s+/g, " ").trim();

function readLine(line: string): { type: BlockType; text: string } | undefined {
  if (!line || /^\|[-| :]+\|$/.test(line)) return undefined;
  const heading = /^(#{1,6}) (.*)$/.exec(line);
  if (heading) return { type: `h${Math.min(heading[1].length, 3)}` as BlockType, text: heading[2] };
  if (/^[-*] /.test(line)) return { type: "ul", text: line.slice(2) };
  const numbered = /^\d+\. (.*)$/.exec(line);
  if (numbered) return { type: "ol", text: numbered[1] };
  if (line.startsWith("|")) return { type: "tr", text: line.replace(/^\||\|$/g, "").trim() };
  return { type: "p", text: line };
}

export function parseManual(key: string, no: number, source: string): Manual {
  const blocks: Block[] = [];
  for (const raw of source.split("\n")) {
    const read = readLine(raw.trim());
    if (read) blocks.push({ id: `${no}.${blocks.length + 1}`, ...read, plain: plain(read.text) });
  }
  return { key, no, title: blocks.find((b) => b.type === "h1")?.plain ?? key, blocks };
}

export const normal = (text: string): string => plain(text).replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
export const rank = (id: string): number => { const [m, b] = id.split("."); return Number(m) * 100000 + Number(b); };
export const within = (id: string, part: { from: string; to: string }): boolean => rank(id) >= rank(part.from) && rank(id) <= rank(part.to);
