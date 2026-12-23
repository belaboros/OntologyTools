import { describe, expect, it } from "vitest";
import { edgesBetween, node, readFixture } from "./helpers.ts";

const EX = "http://example.org/ext#";

describe("external nodes (FR-8)", () => {
  const graph = readFixture("external.owl.ttl");

  it("undeclared superclass is an external node", () => {
    expect(node(graph, "http://www.w3.org/ns/prov#Activity")).toEqual({
      key: "http://www.w3.org/ns/prov#Activity",
      kind: "external",
      label: "prov:Activity",
      iri: "http://www.w3.org/ns/prov#Activity",
      level: 4,
    });
    expect(edgesBetween(graph, `${EX}Activity`, "http://www.w3.org/ns/prov#Activity")).toHaveLength(1);
  });

  it("an undeclared IRI without a prefix is external and labelled with its full IRI", () => {
    expect(node(graph, "http://other.org/Agent")).toMatchObject({ kind: "external", label: "http://other.org/Agent" });
  });

  it("declared classes stay class nodes", () => {
    expect(node(graph, `${EX}Activity`)?.kind).toBe("class");
    expect(node(graph, `${EX}Person`)?.kind).toBe("class");
  });
});
