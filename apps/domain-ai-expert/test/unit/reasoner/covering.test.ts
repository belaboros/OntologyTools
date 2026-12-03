import { describe, expect, it } from "vitest";
import { renderTriple, RDF_TYPE, type Triple } from "../../../src/graph/index.ts";
import { chainOf, type ChainNode, type ClashChain } from "../../../src/reasoner/index.ts";
import { reasonFixture } from "../../support/reasoning.ts";

const C = "http://example.org/cov#";
const { ontology, reasoning } = reasonFixture("covering.ttl");
const r = (t: Triple) => renderTriple(reasoning.store, t, ontology.prefixes);

function leaves(node: ChainNode | ClashChain): ChainNode[] {
  const kids = node.children.flatMap((c) => (c.children.length === 0 ? [c] : leaves(c)));
  const refuted = (node.refutations ?? []).flatMap((ref) => leaves(ref.clash));
  return [...kids, ...refuted];
}

describe("covering axiom (FR-3, Q20, AC-3 covering)", () => {
  it("cov-one: types an individual that contradicts all members but one with that member", () => {
    const t: Triple = [`${C}s1`, RDF_TYPE, `${C}B`];
    expect(reasoning.store.has(t)).toBe(true);
    const d = reasoning.derivation(t)!;
    expect(d.rule).toBe("cov-one");
    expect(d.premises.map(r)).toEqual([":s1 a (:A or :B or :C)"]);
    expect(d.refutations!.map((ref) => r(ref.assumption))).toEqual([":s1 a :A", ":s1 a :C"]);
    for (const ref of d.refutations!) {
      expect(["eq-diff3", "eq-diff2"]).toContain(ref.clash.rule);
      const kinds = leaves(ref.clash).map((l) => l.kind);
      expect(kinds).toContain("assumption");
      expect(kinds.every((k) => k === "assumption" || k === "stated")).toBe(true);
    }
  });

  it("cov-none: reports an individual that contradicts every member as an inconsistency", () => {
    const clash = reasoning.clashes.find((c) => c.rule === "cov-none");
    expect(clash?.premises.map(r)).toEqual([":s2 a (:A or :B or :C)"]);
    expect(clash?.refutations?.map((ref) => r(ref.assumption))).toEqual([":s2 a :A", ":s2 a :B", ":s2 a :C"]);
    expect(reasoning.clashes.filter((c) => c.rule === "cov-none")).toHaveLength(1);
  });

  it("infers nothing for an individual no member contradicts", () => {
    for (const k of ["A", "B", "C"]) expect(reasoning.store.has([`${C}s3`, RDF_TYPE, `${C}${k}`])).toBe(false);
  });

  it("chains of a cov-one triple end in stated triples, with the refutations as sub-chains", () => {
    const chain = chainOf(reasoning, [`${C}s1`, RDF_TYPE, `${C}B`]);
    expect(chain.rule).toBe("cov-one");
    expect(chain.refutations).toHaveLength(2);
    expect(leaves(chain).every((l) => l.kind === "stated" || l.kind === "assumption")).toBe(true);
  });
});
