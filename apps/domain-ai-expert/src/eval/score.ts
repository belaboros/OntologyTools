// The pass rule per golden item (plan 0008, Data and interfaces): no unverified citation; every required
// IRI in a verified citation or its chain; statement verdicts from check_statement equal the expected ones;
// out-of-scope items need the not-covered marker, zero citations and at least one search; any other answer
// must cite evidence (spec edge case: an answer with no citation is a failure); no citation
// names a forbidden IRI.
import type { AnswerEvent, ChainDto, CitationDto } from "../api/index.ts";
import type { GoldenItem } from "./golden.ts";

export interface ItemRun {
  answer?: AnswerEvent;
  error?: string;
}

export interface Score {
  pass: boolean;
  reasons: string[];
}

/** The names in a triple in notation: split on spaces and expression punctuation. */
function names(triple: string): string[] {
  return triple.split(/[\s(){},]+/).filter(Boolean);
}

function chainTriples(chain: ChainDto | undefined): string[] {
  if (!chain) return [];
  return [chain.triple, ...chain.children.flatMap(chainTriples)];
}

function verifiedNames(citations: CitationDto[]): Set<string> {
  const triples = citations.filter((c) => c.status !== "unverified").flatMap((c) => [c.triple ?? c.raw, ...chainTriples(c.chain)]);
  return new Set(triples.flatMap(names));
}

function citationProblems(item: GoldenItem, answer: AnswerEvent): string[] {
  const reasons: string[] = [];
  if (answer.flags.noEvidence) reasons.push("cites no evidence");
  const unverified = answer.citations.filter((c) => c.status === "unverified");
  if (unverified.length > 0) reasons.push(`unverified: ${unverified.map((c) => c.raw).join(" | ")}`);
  const seen = verifiedNames(answer.citations);
  for (const iri of item.requiredIris) if (!seen.has(iri)) reasons.push(`missing ${iri}`);
  const cited = new Set(answer.citations.flatMap((c) => names(c.triple ?? c.raw)));
  for (const iri of item.forbiddenCitations) if (cited.has(iri)) reasons.push(`forbidden ${iri}`);
  return reasons;
}

function verdictProblems(item: GoldenItem, answer: AnswerEvent): string[] {
  if (!item.expect) return [];
  const table = answer.verdicts.at(-1);
  if (!table) return ["no check_statement result"];
  const got = { overall: table.overall, parts: table.parts.map((p) => p.verdict) };
  const same = got.overall === item.expect.overall && JSON.stringify(got.parts) === JSON.stringify(item.expect.parts);
  return same ? [] : [`verdict ${got.overall} [${got.parts.join(", ")}], expected ${item.expect.overall} [${item.expect.parts.join(", ")}]`];
}

function outOfScopeProblems(answer: AnswerEvent): string[] {
  const reasons: string[] = [];
  if (answer.notCovered === undefined) reasons.push("no not-covered marker");
  if (answer.citations.length > 0) reasons.push(`cites ${answer.citations.length} triple(s)`);
  if (answer.searches.length === 0) reasons.push("ran no search");
  return reasons;
}

export function scoreItem(item: GoldenItem, run: ItemRun): Score {
  if (run.error !== undefined) return { pass: false, reasons: [`error: ${run.error}`] };
  if (!run.answer) return { pass: false, reasons: ["no answer"] };
  const reasons = item.kind === "out-of-scope" ? outOfScopeProblems(run.answer) : [...citationProblems(item, run.answer), ...verdictProblems(item, run.answer)];
  return { pass: reasons.length === 0, reasons };
}
