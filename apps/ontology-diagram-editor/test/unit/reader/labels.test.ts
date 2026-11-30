import { describe, expect, it } from "vitest";
import { node, readFixture } from "./helpers.ts";

const EX = "http://example.org/labels#";

describe("labels (FR-9)", () => {
  const graph = readFixture("labels.owl.ttl");

  it("prefers @en", () => {
    expect(node(graph, `${EX}Bilingual`)?.label).toBe("y");
  });

  it("then a label without a language", () => {
    expect(node(graph, `${EX}Plain`)?.label).toBe("no language");
  });

  it("then the first by language tag", () => {
    expect(node(graph, `${EX}OnlyOther`)?.label).toBe("aaa");
  });

  it("falls back to prefixed name", () => {
    expect(node(graph, `${EX}NoLabel`)?.label).toBe(":NoLabel");
  });

  it("falls back to the full IRI when no prefix matches", () => {
    expect(node(graph, "http://elsewhere.org/Unprefixed")?.label).toBe("http://elsewhere.org/Unprefixed");
  });

  it("keeps the full IRI on the node for the tooltip", () => {
    expect(node(graph, `${EX}NoLabel`)?.iri).toBe(`${EX}NoLabel`);
  });
});
