// The forward-chaining engine (domain-ai-expert/ADR-1001). Triples are processed from a FIFO agenda;
// each popped triple fires every rule in RULES order, joined against everything added so far. That is
// complete (every pair of premises meets when the later one is popped) and deterministic. Each inferred
// triple keeps the first derivation found; its premises were all added before it, so chains are acyclic.
import { isIri, isLiteral, listMembers, OWL, RDF, RDFS, tripleKey, TripleStore, type Triple } from "../graph/index.ts";
import type { Clash, Derivation, Finding, Rule, RuleContext } from "./types.ts";

const REFLEXIVE_SKIP = new Set<string>([RDFS.subClassOf, RDFS.subPropertyOf, OWL.equivalentClass, OWL.equivalentProperty, OWL.sameAs]);

function acceptable(t: Triple): boolean {
  if (isLiteral(t[0]) || !isIri(t[1])) return false;
  return !(t[0] === t[2] && REFLEXIVE_SKIP.has(t[1]));
}

export interface EngineOptions {
  /** Stop as soon as a clash that is not in `knownClashes` appears (covering-axiom trials). */
  stopOnNewClash?: boolean;
  knownClashes?: ReadonlySet<string>;
}

export function clashKey(c: Clash): string {
  return `${c.rule}|${c.premises.map(tripleKey).join("|")}`;
}

export class Closure {
  readonly store: TripleStore;
  readonly stated: TripleStore;
  readonly derivations: Map<string, Derivation>;
  readonly clashes: Clash[];
  readonly clashKeys: Set<string>;
  /** Triples added as hypotheses (check_statement); leaves of kind "hypothesis" in chains. */
  readonly hypotheses: Set<string>;
  /** The assumption of a covering-axiom trial; a leaf of kind "assumption". */
  assumption?: Triple;
  /** Union typings the covering-axiom pass has already decided. */
  readonly covered: Set<string>;
  private readonly rules: readonly Rule[];
  private queue: Triple[] = [];
  private newClash = false;

  constructor(stated: TripleStore, rules: readonly Rule[], from?: Closure) {
    this.stated = stated;
    this.rules = rules;
    const base = from ?? { store: stated, derivations: [], clashes: [], clashKeys: [], hypotheses: [], covered: [] };
    this.store = base.store.clone();
    this.derivations = new Map(base.derivations);
    this.clashes = base.clashes.slice();
    this.clashKeys = new Set(base.clashKeys);
    this.hypotheses = new Set(base.hypotheses);
    this.covered = new Set(base.covered);
    this.queue = from ? [] : stated.all().slice();
  }

  context(): RuleContext {
    return { store: this.store, members: (head) => listMembers(this.store, head, RDF.first, RDF.rest, RDF.nil) };
  }

  /** Adds a triple with its derivation (or as a premise-free fact when `derivation` is undefined). */
  add(t: Triple, derivation?: Derivation): boolean {
    if (!acceptable(t) || !this.store.add(t)) return false;
    if (derivation) this.derivations.set(tripleKey(t), derivation);
    this.queue.push(t);
    return true;
  }

  /** Adds a premise-free triple that is not stated (a hypothesis or a trial assumption). */
  assume(t: Triple, kind: "hypothesis" | "assumption"): boolean {
    if (kind === "hypothesis") this.hypotheses.add(tripleKey(t));
    else this.assumption = t;
    return this.add(t);
  }

  /** Records a clash found outside the rules (covering axiom). */
  addClash(c: Clash): void {
    const key = clashKey(c);
    if (this.clashKeys.has(key)) return;
    this.clashKeys.add(key);
    this.clashes.push(c);
  }

  private record(f: Finding, rule: string, options: EngineOptions): void {
    const derivation: Derivation = f.refutations ? { rule, premises: f.premises, refutations: f.refutations } : { rule, premises: f.premises };
    if (f.triple) {
      this.add(f.triple, derivation);
      return;
    }
    const before = this.clashes.length;
    this.addClash(derivation);
    if (this.clashes.length > before && options.stopOnNewClash && !options.knownClashes?.has(clashKey(derivation))) this.newClash = true;
  }

  /** Runs the agenda to a fixpoint. Returns false if it stopped early on a new clash. */
  run(options: EngineOptions = {}): boolean {
    const ctx = this.context();
    while (this.queue.length > 0) {
      const t = this.queue.shift()!;
      for (const rule of this.rules) {
        for (const f of rule.fire(t, ctx)) this.record(f, rule.name, options);
        if (this.newClash) return false;
      }
    }
    return true;
  }
}
