// check_statement (FR-11, domain-ai-expert/ADR-0003): turns the model's parts in the notation into
// hypothesis triples and returns the reasoner's verdicts. The model only splits and phrases; it never
// decides a verdict.
import { canonicalExpr, canonicalTerm, FRESH_PREFIX, isBlank, parseTriple, type Expr, type Triple } from "../graph/index.ts";
import { checkPart, overallVerdict, type ChainNode, type ClashChain, type HypothesisPart, type Verdict } from "../reasoner/index.ts";
import { includeChains, type Evidence, type ToolScope } from "./context.ts";
import { allowedTriple, render } from "./triples.ts";

export interface PartInput {
  text: string;
  given: string[];
  claim: string[];
}

export interface PartOutput {
  text: string;
  verdict: Verdict;
  /** The stated triples the verdict rests on (cite these). */
  basis: string[];
  /** Basis triples left out because they are above the teacher level. */
  hiddenBasis?: number;
  rule?: string;
  chain?: unknown;
  clash?: { rule: string; chain?: unknown };
  note?: string;
}

const blankIndex = new WeakMap<Evidence, Map<string, string>>();

function blanksByShape(evidence: Evidence): Map<string, string> {
  const known = blankIndex.get(evidence);
  if (known) return known;
  const store = evidence.reasoning.store;
  const map = new Map<string, string>();
  for (const t of store.all()) {
    for (const term of [t[0], t[2]]) if (isBlank(term) && !map.has(canonicalTerm(store, term))) map.set(canonicalTerm(store, term), term);
  }
  blankIndex.set(evidence, map);
  return map;
}

function termOf(evidence: Evidence, e: Expr): string {
  if (e.kind === "iri") return e.iri;
  if (e.kind === "literal") return e.term;
  if (e.kind === "fresh") return `${FRESH_PREFIX}${e.name}`;
  const found = blanksByShape(evidence).get(canonicalExpr(e));
  if (found === undefined) throw new Error(`the class expression ${canonicalExpr(e)} does not occur in the ontology`);
  return found;
}

function toTriples(evidence: Evidence, lines: string[]): Triple[] {
  return lines.map((line) => {
    const parsed = parseTriple(line, evidence.ontology.prefixes);
    if (!parsed) throw new Error(`"${line}" is not a triple in the notation of the tool results`);
    return [termOf(evidence, parsed[0]), termOf(evidence, parsed[1]), termOf(evidence, parsed[2])];
  });
}

function leaves(node: ChainNode | ClashChain, out: ChainNode[] = []): ChainNode[] {
  for (const c of node.children) {
    if (c.children.length === 0) out.push(c);
    else leaves(c, out);
  }
  for (const r of node.refutations ?? []) leaves(r.clash, out);
  return out;
}

function view(evidence: Evidence, node: ChainNode | ClashChain): unknown {
  const kids = node.children.map((c) => (c.children.length === 0 ? `${c.kind === "stated" ? "" : `${c.kind}: `}${render(evidence, c.triple)}` : view(evidence, c)));
  const refuted = (node.refutations ?? []).map((r) => ({ assume: render(evidence, r.assumption), refutedBy: view(evidence, r.clash) }));
  return refuted.length > 0 ? { rule: node.rule, from: kids, refutations: refuted } : { rule: node.rule, from: kids };
}

function basisOf(evidence: Evidence, scope: ToolScope, roots: (ChainNode | ClashChain)[]): Pick<PartOutput, "basis" | "hiddenBasis"> {
  const stated = roots.flatMap((r) => leaves(r)).filter((l) => l.kind === "stated").map((l) => l.triple);
  const unique = [...new Map(stated.map((t) => [render(evidence, t), t])).entries()];
  const shown = unique.filter(([, t]) => allowedTriple(evidence, scope, t)).map(([text]) => text);
  return shown.length < unique.length ? { basis: shown, hiddenBasis: unique.length - shown.length } : { basis: shown };
}

function checkOne(evidence: Evidence, scope: ToolScope, input: PartInput): PartOutput {
  let part: HypothesisPart;
  try {
    part = { given: toTriples(evidence, input.given), claim: toTriples(evidence, input.claim) };
  } catch (error) {
    return { text: input.text, verdict: "Unknown", basis: [], note: error instanceof Error ? error.message : String(error) };
  }
  const result = checkPart(evidence.reasoning, part);
  const roots: (ChainNode | ClashChain)[] = result.clash ? [result.clash] : result.evidence;
  const out: PartOutput = { text: input.text, verdict: result.verdict, ...basisOf(evidence, scope, roots) };
  if (result.clash) out.clash = includeChains(scope) ? { rule: result.clash.rule, chain: view(evidence, result.clash) } : { rule: result.clash.rule };
  else if (result.evidence.length > 0 && includeChains(scope)) out.chain = result.evidence.map((e) => (e.children.length === 0 ? render(evidence, e.triple) : view(evidence, e)));
  if (result.verdict === "Unknown") out.note = "Neither entailed nor contradicted: the ontology does not say (open world).";
  return out;
}

export function checkStatement(evidence: Evidence, scope: ToolScope, parts: PartInput[]): { overall: string; parts: PartOutput[] } {
  const outputs = parts.map((p) => checkOne(evidence, scope, p));
  return { overall: overallVerdict(outputs.map((o) => o.verdict)), parts: outputs };
}
