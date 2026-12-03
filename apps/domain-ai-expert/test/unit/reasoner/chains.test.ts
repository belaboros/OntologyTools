import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RULE_NAMES, type ChainNode, type ClashChain, type Reasoning } from "../../../src/reasoner/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";
import { reasonFixture } from "../../support/reasoning.ts";

/** Problems with a chain: a leaf that is not a stated triple of the file, or an inner node without a known rule. */
function leafProblem(node: ChainNode, reasoning: Reasoning): string[] {
  return node.kind === "stated" && reasoning.isStated(node.triple) ? [] : [`leaf ${node.triple.join(" ")} is ${node.kind}`];
}

function problems(node: ChainNode | ClashChain, reasoning: Reasoning, out: string[] = []): string[] {
  if ("triple" in node && node.children.length === 0) {
    out.push(...leafProblem(node, reasoning));
    return out;
  }
  if (!node.rule || !RULE_NAMES.has(node.rule)) out.push(`inner node with rule ${node.rule}`);
  for (const child of node.children) problems(child, reasoning, out);
  for (const ref of node.refutations ?? []) {
    // Inside a refutation the assumed triple is the one allowed non-stated leaf.
    const sub = problems(ref.clash, reasoning).filter((p) => !p.startsWith(`leaf ${ref.assumption.join(" ")} is assumption`));
    out.push(...sub);
  }
  return out;
}

function checkAll(name: string): number {
  const { reasoning } = reasonFixture(name);
  let checked = 0;
  for (const t of reasoning.inferred()) {
    expect(problems(reasoning.chain(t), reasoning), `${name}: ${t.join(" ")}`).toEqual([]);
    checked += 1;
  }
  for (const c of reasoning.clashes) expect(problems(reasoning.clashChain(c), reasoning), `${name}: clash ${c.rule}`).toEqual([]);
  return checked;
}

describe("chains (FR-8, AC-8)", () => {
  it("every inferred triple of the ACME closure has a chain ending in stated triples, rules named", () => {
    expect(checkAll("acme-v2.owl.ttl")).toBeGreaterThan(50);
  });

  const ruleFixtures = readdirSync(path.join(FIXTURES, "rules")).filter((f) => f.endsWith(".ttl"));
  for (const file of ruleFixtures) {
    it(`every inferred triple and clash of rules/${file} has a valid chain`, () => {
      checkAll(`rules/${file}`);
    });
  }

  it("covering and inconsistency fixtures have valid chains, refutations included", () => {
    checkAll("covering.ttl");
    checkAll("inconsistent.ttl");
  });

  it("chains are trees from the triple down: the root is the triple asked for", () => {
    const { reasoning } = reasonFixture("rules/scm-sco.ttl");
    const t = reasoning.inferred()[0]!;
    const chain = reasoning.chain(t);
    expect(chain.triple).toEqual(t);
    expect(chain.kind).toBe("inferred");
    expect(chain.children.map((c) => c.kind)).toEqual(["stated", "stated"]);
  });
});
