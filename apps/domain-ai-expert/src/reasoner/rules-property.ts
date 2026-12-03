// OWL 2 RL property and equality rules (W3C names), FR-3, plus prp-spo2 for property chains whose
// steps may be inverse properties (ACME's :nextStep).
import { OWL, RDF, type Triple } from "../graph/index.ts";
import { patternRule } from "./pattern.ts";
import type { Finding, Rule, RuleContext } from "./types.ts";

const T = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const SAME = OWL.sameAs;
// Equality replacement never rewrites the structure of lists and class expressions: that would change
// what a blank node means (e.g. a hasValue restriction or a list member) instead of stating a new fact.
const STRUCTURAL = new Set<string>([
  RDF.first, RDF.rest, OWL.onProperty, OWL.hasValue, OWL.someValuesFrom, OWL.allValuesFrom, OWL.onClass,
  OWL.unionOf, OWL.intersectionOf, OWL.oneOf, OWL.complementOf, OWL.members, OWL.distinctMembers, OWL.propertyChainAxiom,
]);
const notStructural = (x: Readonly<Record<string, string>>): boolean => !STRUCTURAL.has(x["?p"]!);
const distinct = (a: string, b: string) => (x: Readonly<Record<string, string>>) => x[a] !== x[b];

interface Step {
  prop: string;
  inverse: boolean;
}

interface Path {
  node: string;
  triples: Triple[];
}

function steps(ctx: RuleContext, list: string): Step[] {
  return ctx.members(list).map((m) => {
    const inv = ctx.store.object(m, OWL.inverseOf);
    return inv !== undefined && m.startsWith("_:") ? { prop: inv, inverse: true } : { prop: m, inverse: false };
  });
}

/** Paths from `node` along steps[from..] (direction +1) or steps[..from] backwards (direction -1). */
function walk(ctx: RuleContext, chain: Step[], index: number, direction: 1 | -1, start: Path): Path[] {
  if (index < 0 || index >= chain.length) return [start];
  const step = chain[index]!;
  const forward = (direction === 1) !== step.inverse;
  const edges = forward ? ctx.store.match(start.node, step.prop) : ctx.store.match(undefined, step.prop, start.node);
  const out: Path[] = [];
  for (const e of edges) {
    const next = forward ? e[2] : e[0];
    const triples = direction === 1 ? [...start.triples, e] : [e, ...start.triples];
    out.push(...walk(ctx, chain, index + direction, direction, { node: next, triples }));
  }
  return out;
}

function chainFindings(ctx: RuleContext, axiom: Triple, t: Triple): Finding[] {
  const chain = steps(ctx, axiom[2]);
  const out: Finding[] = [];
  chain.forEach((step, k) => {
    if (step.prop !== t[1]) return;
    const [from, to] = step.inverse ? [t[2], t[0]] : [t[0], t[2]];
    for (const left of walk(ctx, chain, k - 1, -1, { node: from, triples: [] })) {
      for (const right of walk(ctx, chain, k + 1, 1, { node: to, triples: [] })) {
        out.push({ triple: [left.node, axiom[0], right.node], premises: [axiom, ...left.triples, t, ...right.triples] });
      }
    }
  });
  return out;
}

const prpSpo2: Rule = {
  name: "prp-spo2",
  kind: "triple",
  fire(t, ctx) {
    return ctx.store.match(undefined, OWL.propertyChainAxiom).flatMap((axiom) => chainFindings(ctx, axiom, t));
  },
};

export const PROPERTY_RULES: Rule[] = [
  prpSpo2,
  patternRule({ name: "prp-eqp1", premises: [["?p1", OWL.equivalentProperty, "?p2"], ["?x", "?p1", "?y"]], conclusions: [["?x", "?p2", "?y"]] }),
  patternRule({ name: "prp-eqp2", premises: [["?p1", OWL.equivalentProperty, "?p2"], ["?x", "?p2", "?y"]], conclusions: [["?x", "?p1", "?y"]] }),
  patternRule({ name: "prp-inv1", premises: [["?p1", OWL.inverseOf, "?p2"], ["?x", "?p1", "?y"]], conclusions: [["?y", "?p2", "?x"]] }),
  patternRule({ name: "prp-inv2", premises: [["?p1", OWL.inverseOf, "?p2"], ["?x", "?p2", "?y"]], conclusions: [["?y", "?p1", "?x"]] }),
  patternRule({ name: "prp-symp", premises: [["?p", T, OWL.SymmetricProperty], ["?x", "?p", "?y"]], conclusions: [["?y", "?p", "?x"]] }),
  patternRule({ name: "prp-trp", premises: [["?p", T, OWL.TransitiveProperty], ["?x", "?p", "?y"], ["?y", "?p", "?z"]], conclusions: [["?x", "?p", "?z"]] }),
  patternRule({
    name: "prp-fp", premises: [["?p", T, OWL.FunctionalProperty], ["?x", "?p", "?y1"], ["?x", "?p", "?y2"]], conclusions: [["?y1", SAME, "?y2"]], where: distinct("?y1", "?y2"),
  }),
  patternRule({
    name: "prp-ifp", premises: [["?p", T, OWL.InverseFunctionalProperty], ["?x1", "?p", "?y"], ["?x2", "?p", "?y"]], conclusions: [["?x1", SAME, "?x2"]], where: distinct("?x1", "?x2"),
  }),
  patternRule({ name: "eq-sym", premises: [["?x", SAME, "?y"]], conclusions: [["?y", SAME, "?x"]] }),
  patternRule({ name: "eq-trans", premises: [["?x", SAME, "?y"], ["?y", SAME, "?z"]], conclusions: [["?x", SAME, "?z"]] }),
  patternRule({ name: "eq-rep-s", premises: [["?s", SAME, "?s2"], ["?s", "?p", "?o"]], conclusions: [["?s2", "?p", "?o"]], where: notStructural }),
  patternRule({ name: "eq-rep-p", premises: [["?p", SAME, "?p2"], ["?s", "?p", "?o"]], conclusions: [["?s", "?p2", "?o"]] }),
  patternRule({ name: "eq-rep-o", premises: [["?o", SAME, "?o2"], ["?s", "?p", "?o"]], conclusions: [["?s", "?p", "?o2"]], where: notStructural }),
];
