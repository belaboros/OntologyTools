// Spec 0002 FR-1 (AC-1): an element's level from any `level` property, integers only, clamped,
// lowest value wins, default 4.
import { describe, expect, it } from "vitest";
import { node, readFixture, readText } from "./helpers.ts";

const L = "http://example.org/levels#";

describe("element levels (FR-1)", () => {
  const graph = readFixture("levels.owl.ttl");
  const levelOf = (local: string) => node(graph, L + local)?.level;

  it("levels: 1, other-namespace 2, 7→4, 0→1, 'high'→4, none→4, {3,2}→2", () => {
    expect(["One", "OtherNamespaceTwo", "Seven", "Zero", "High", "NoLevel", "ThreeAndTwo"].map(levelOf)).toEqual([1, 2, 4, 1, 4, 4, 2]);
  });

  it("graph.levels holds only elements with a valid value", () => {
    expect(graph.levels.get(`${L}One`)).toBe(1);
    expect(graph.levels.get(`${L}ThreeAndTwo`)).toBe(2);
    expect(graph.levels.has(`${L}High`)).toBe(false);
    expect(graph.levels.has(`${L}NoLevel`)).toBe(false);
  });
});

describe("level literal forms (FR-1, plan; review T26)", () => {
  it("language-tagged level values are ignored; plain ones count", () => {
    const text = `@prefix : <${L}> . @prefix owl: <http://www.w3.org/2002/07/owl#> .
:Tagged a owl:Class ; :level "1"@en .
:Plain a owl:Class ; :level "2" .`;
    const graph = readText(text);
    expect(node(graph, L + "Tagged")?.level).toBe(4);
    expect(node(graph, L + "Plain")?.level).toBe(2);
  });
});
