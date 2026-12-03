// Clash rules (FR-3, FR-18): they produce inconsistencies, not triples. cax-dw, cax-adc, eq-diff1/2/3 and
// cls-nothing2 are OWL 2 RL; oo-clash (an individual of a oneOf class that is different from every
// member) goes beyond RL.
import { OWL, RDF_TYPE as T, type Triple } from "../graph/index.ts";
import { patternRule } from "./pattern.ts";
import type { Finding, Rule, RuleContext } from "./types.ts";

interface Axiom {
  triple: Triple;
  members: string[];
}

function axioms(ctx: RuleContext, type: string, listPredicate: string): Axiom[] {
  return ctx.store
    .match(undefined, T, type)
    .flatMap(([node]) => ctx.store.match(node, listPredicate).map((triple) => ({ triple, members: ctx.members(triple[2]) })));
}

const caxAdc: Rule = {
  name: "cax-adc",
  kind: "clash",
  fire(t, ctx) {
    if (t[1] !== T) return [];
    const out: Finding[] = [];
    for (const ax of axioms(ctx, OWL.AllDisjointClasses, OWL.members)) {
      const i = ax.members.indexOf(t[2]);
      if (i < 0) continue;
      ax.members.forEach((other, j) => {
        if (j === i || !ctx.store.has([t[0], T, other])) return;
        const [a, b] = i < j ? [t[2], other] : [other, t[2]];
        out.push({ premises: [ax.triple, [t[0], T, a], [t[0], T, b]] });
      });
    }
    return out;
  },
};

function allDifferentClash(name: string, listPredicate: string): Rule {
  return {
    name,
    kind: "clash",
    fire(t, ctx) {
      if (t[1] !== OWL.sameAs) return [];
      return axioms(ctx, OWL.AllDifferent, listPredicate)
        .filter((ax) => {
          const i = ax.members.indexOf(t[0]);
          const j = ax.members.indexOf(t[2]);
          return i >= 0 && j >= 0 && i < j;
        })
        .map((ax) => ({ premises: [ax.triple, t] }));
    },
  };
}

/** A stated or inferred reason why x and m are different, or undefined. */
function differenceEvidence(ctx: RuleContext, x: string, m: string): Triple | undefined {
  const direct = ctx.store.match(x, OWL.differentFrom, m)[0] ?? ctx.store.match(m, OWL.differentFrom, x)[0];
  if (direct) return direct;
  for (const pred of [OWL.distinctMembers, OWL.members]) {
    const ax = axioms(ctx, OWL.AllDifferent, pred).find((a) => a.members.includes(x) && a.members.includes(m));
    if (ax) return ax.triple;
  }
  return undefined;
}

function oneOfClash(ctx: RuleContext, typing: Triple): Finding | undefined {
  const list = ctx.store.object(typing[2], OWL.oneOf);
  if (list === undefined) return undefined;
  const members = ctx.members(list);
  if (members.includes(typing[0])) return undefined;
  const evidence: Triple[] = [];
  for (const m of members) {
    const e = differenceEvidence(ctx, typing[0], m);
    if (!e) return undefined;
    if (!evidence.includes(e)) evidence.push(e);
  }
  return { premises: [typing, ...evidence] };
}

const ooClash: Rule = {
  name: "oo-clash",
  kind: "clash",
  fire(t, ctx) {
    const subjects = t[1] === T ? [] : t[1] === OWL.differentFrom ? [t[0], t[2]] : [];
    const typings = t[1] === T ? [t] : subjects.flatMap((s) => ctx.store.match(s, T).slice());
    return typings.map((typing) => oneOfClash(ctx, typing)).filter((f): f is Finding => f !== undefined);
  },
};

export const CLASH_RULES: Rule[] = [
  patternRule({ name: "cax-dw", premises: [["?c1", OWL.disjointWith, "?c2"], ["?x", T, "?c1"], ["?x", T, "?c2"]] }),
  caxAdc,
  patternRule({ name: "eq-diff1", premises: [["?x", OWL.sameAs, "?y"], ["?x", OWL.differentFrom, "?y"]] }),
  allDifferentClash("eq-diff2", OWL.members),
  allDifferentClash("eq-diff3", OWL.distinctMembers),
  patternRule({ name: "cls-nothing2", premises: [["?x", T, OWL.Nothing]] }),
  ooClash,
];
