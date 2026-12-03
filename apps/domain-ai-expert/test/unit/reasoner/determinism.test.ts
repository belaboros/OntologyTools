import { describe, expect, it } from "vitest";
import { reasonFixture, renderClashes, renderInferred } from "../../support/reasoning.ts";

describe("reasoner determinism (NFR)", () => {
  it("gives identical inferences, derivations and clashes on two runs over ACME", () => {
    const a = reasonFixture("acme-v2.owl.ttl");
    const b = reasonFixture("acme-v2.owl.ttl");
    expect(renderInferred(b.ontology, b.reasoning)).toEqual(renderInferred(a.ontology, a.reasoning));
    expect(renderClashes(b.ontology, b.reasoning)).toEqual(renderClashes(a.ontology, a.reasoning));
    expect(a.reasoning.inferred().length).toBeGreaterThan(50);
  });
});
