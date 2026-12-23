// Spec 0016 AC-9: ontologies without a union in any domain or range are read exactly as before. The
// snapshot was taken before spec 0016 changed the reader; a difference is a regression, not an update.
import { describe, expect, it } from "vitest";
import { readFixture } from "./helpers.ts";

describe("ontologies without union domains or ranges (spec 0016)", () => {
  it.each(["acme-v2", "acme-v3", "acme-v5"])("AC-9: nodes, edges and not-drawn list of %s match the snapshot", (name) => {
    const { nodes, edges, ontology } = readFixture(`${name}.owl.ttl`);
    expect(nodes.length).toBeGreaterThan(0);
    expect({ nodes, edges, undrawnProperties: ontology.undrawnProperties }).toMatchSnapshot();
  });
});
