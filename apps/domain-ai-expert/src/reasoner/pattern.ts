// Declarative rules: premise patterns with ?variables, joined from the triggering triple in every
// position it can take. Hidden premises (the structure of a blank-node class expression) are matched
// but not recorded, because the expression's rendering already shows them.
import type { Triple } from "../graph/index.ts";
import type { Finding, Rule, RuleContext } from "./types.ts";

export type Pattern = readonly [string, string, string];
export type Binding = Readonly<Record<string, string>>;

export interface PatternRuleSpec {
  name: string;
  premises: readonly Pattern[];
  hidden?: readonly number[];
  conclusions?: readonly Pattern[];
  where?: (b: Binding) => boolean;
}

const isVar = (term: string): boolean => term.startsWith("?");

function unify(pattern: Pattern, t: Triple, b: Binding): Binding | undefined {
  const out: Record<string, string> = { ...b };
  for (let i = 0; i < 3; i += 1) {
    const p = pattern[i]!;
    const v = t[i]!;
    if (!isVar(p)) {
      if (p !== v) return undefined;
    } else if (out[p] === undefined) out[p] = v;
    else if (out[p] !== v) return undefined;
  }
  return out;
}

function resolve(term: string, b: Binding): string | undefined {
  return isVar(term) ? b[term] : term;
}

function instantiate(pattern: Pattern, b: Binding): Triple {
  return [resolve(pattern[0], b)!, resolve(pattern[1], b)!, resolve(pattern[2], b)!];
}

interface Match {
  binding: Binding;
  used: Triple[];
}

function join(spec: PatternRuleSpec, ctx: RuleContext, order: number[], start: Match): Match[] {
  let partial: Match[] = [start];
  for (const index of order) {
    const pattern = spec.premises[index]!;
    const next: Match[] = [];
    for (const m of partial) {
      const candidates = ctx.store.match(resolve(pattern[0], m.binding), resolve(pattern[1], m.binding), resolve(pattern[2], m.binding));
      for (const c of candidates) {
        const binding = unify(pattern, c, m.binding);
        if (binding) next.push({ binding, used: m.used });
      }
    }
    partial = next;
  }
  return partial;
}

function findingsFor(spec: PatternRuleSpec, binding: Binding): Finding[] {
  if (spec.where && !spec.where(binding)) return [];
  const hidden = new Set(spec.hidden ?? []);
  const premises = spec.premises.filter((_, i) => !hidden.has(i)).map((p) => instantiate(p, binding));
  if (!spec.conclusions) return [{ premises }];
  return spec.conclusions.map((c) => ({ triple: instantiate(c, binding), premises }));
}

export function patternRule(spec: PatternRuleSpec): Rule {
  const all = spec.premises.map((_, i) => i);
  return {
    name: spec.name,
    kind: spec.conclusions ? "triple" : "clash",
    fire(t, ctx) {
      const out: Finding[] = [];
      for (const i of all) {
        const binding = unify(spec.premises[i]!, t, {});
        if (!binding) continue;
        const rest = all.filter((j) => j !== i);
        for (const m of join(spec, ctx, rest, { binding, used: [t] })) out.push(...findingsFor(spec, m.binding));
      }
      return out;
    },
  };
}
