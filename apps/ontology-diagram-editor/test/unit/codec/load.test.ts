import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { load, serializeLayout } from "../../../src/codec/index.ts";
import { moveLabel, moveNode, moveSegment } from "../../../src/layout/index.ts";
import { invalidRoutes } from "../layout/helpers.ts";
import { ORTHOGONAL, RULES, routesOf } from "../../support/guide.ts";

const measure = (text: string) => text.length * 7;
const acme = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");

async function loaded(text: string, layoutText?: string) {
  const result = await load(text, layoutText, { guide: ORTHOGONAL, measure });
  if ("parseError" in result) throw new Error(result.parseError.message);
  return result;
}

describe("load (FR-16, FR-22)", () => {
  it("no layout file: auto-layout, nothing new or removed", async () => {
    const doc = await loaded(acme);
    expect(Object.keys(doc.layout.nodes)).toHaveLength(doc.graph.nodes.length);
    expect(invalidRoutes(doc.layout)).toEqual([]);
    expect(doc.report).toEqual({ added: 0, removed: 0 });
  });

  it("round trip: load(serialize(layout)) deep-equals layout", async () => {
    const first = await loaded(acme);
    const [n1, n2] = Object.keys(first.layout.nodes);
    const e1 = Object.keys(first.layout.edges)[0]!;
    let edited = moveNode(first.layout, n1!, 37, -21, routesOf(RULES));
    edited = moveNode(edited, n2!, -90, 140, routesOf(RULES));
    edited = moveLabel(edited, e1, 12, 8);
    edited = moveSegment(edited, e1, 0, 3, routesOf(RULES));
    const text = serializeLayout(edited);
    const again = await loaded(acme, text);
    expect(again.layout).toEqual(edited);
    expect(again.report).toEqual({ added: 0, removed: 0 });
    expect(serializeLayout(again.layout)).toBe(text);
  });

  it("parse error: returned with its line, no layout", async () => {
    const result = await load("@prefix : <http://x#> .\n:a :b\n", undefined, { guide: ORTHOGONAL, measure });
    expect(result).toMatchObject({ parseError: { line: expect.any(Number) } });
  });

  it("corrupt layout file: auto-layout and a layout problem in the report", async () => {
    const doc = await loaded(acme, "{ broken");
    expect(doc.report.layoutProblem).toMatch(/not valid JSON/);
    expect(Object.keys(doc.layout.nodes)).toHaveLength(doc.graph.nodes.length);
  });
});
