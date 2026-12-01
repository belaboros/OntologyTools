// Spec 0007 AC-2 (FR-1, NFR "one source"): no hex colour, font size or stroke width is written
// directly in the drawing, layout or draw.io code; every visual value comes from the design guide.
// Allowed: the guide's schema (src/guide, not scanned), and stroke widths given by the named
// interaction constants of diagram-view's style.ts (hit bands and the 1-screen-pixel chrome line).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const appDir = path.resolve(import.meta.dirname, "../../..");
const SCANNED = ["src/ui/diagram", "src/autolayout", "src/layout", "src/drawio"];

/** Interaction sizes, not part of the look (plan 0007 verification map, AC-2). */
const ALLOWED_WIDTHS = ["FRAME_HIT_BAND", "EDGE_HIT_BAND", "SEGMENT_HIT_BAND", "SCREEN_HAIRLINE"];

const RULES: [string, RegExp][] = [
  ["hex colour", /(?<![\w/])#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b/i],
  ["font size", /(?:font-size|fontSize)\s*[:=]\s*["'{]?\s*\d/],
  ["font size in a font shorthand", /\bfont\s*[:=]\s*["'`]?[^;"'`]*\d+px/],
  ["stroke width", /(?:stroke-width|strokeWidth)\s*[:=]\s*["'{]?\s*\d/],
];

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? filesUnder(full) : /\.(ts|tsx)$/.test(e.name) ? [full] : [];
  });
}

export function findings(text: string, file: string): string[] {
  const out: string[] = [];
  text.split("\n").forEach((line, i) => {
    for (const [what, re] of RULES) {
      const match = re.exec(line);
      if (match) out.push(`${file}:${i + 1}: ${what}: ${line.trim()}`);
    }
  });
  return out;
}

describe("no hard-coded style (AC-2)", () => {
  it("finds no hex colour, font size or stroke width literal in the drawing, layout and draw.io code", () => {
    const found = SCANNED.flatMap((dir) => filesUnder(path.join(appDir, dir))).flatMap((file) => findings(readFileSync(file, "utf8"), path.relative(appDir, file)));
    expect(found).toEqual([]);
  });

  it("the check itself catches each kind of literal", () => {
    expect(findings(`fill: "#0e7490"`, "f")).toHaveLength(1);
    expect(findings(`<rect stroke="#fff" />`, "f")).toHaveLength(1);
    expect(findings(`fontSize=11;`, "f")).toHaveLength(1);
    expect(findings(`font-size: 11px`, "f")).toHaveLength(1);
    expect(findings(`font: 13px system-ui`, "f")).toHaveLength(1);
    expect(findings(`stroke-width="1.5"`, "f")).toHaveLength(1);
    expect(findings(`strokeWidth=2;`, "f")).toHaveLength(1);
    expect(findings(`stroke-width={look.width}`, "f")).toEqual([]);
    expect(findings(`url(#ode-grid) http://x#Abc`, "f")).toEqual([]);
  });

  it("the allowed widths are named constants in diagram-view's style.ts", () => {
    const style = readFileSync(path.join(appDir, "src/ui/diagram/style.ts"), "utf8");
    for (const name of ALLOWED_WIDTHS) expect(style.split("\n").some((line) => line.startsWith(`export const ${name} = `) && /= \d+;$/.test(line)), name).toBe(true);
  });
});
