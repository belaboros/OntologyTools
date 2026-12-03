// Test helpers for the reasoner: load a fixture, reason, render results in the citation notation.
import { parseOntology, renderTriple, type Ontology } from "../../src/graph/index.ts";
import { reason, type Reasoning } from "../../src/reasoner/index.ts";
import { fixture } from "./fixtures.ts";

export function loadFixture(name: string): Ontology {
  const result = parseOntology(fixture(name));
  if (!result.ok) throw new Error(`${name}: ${result.error.message}`);
  return result.ontology;
}

export function reasonFixture(name: string): { ontology: Ontology; reasoning: Reasoning } {
  const ontology = loadFixture(name);
  return { ontology, reasoning: reason(ontology.store) };
}

export interface RenderedFinding {
  triple?: string;
  rule: string;
  premises: string[];
}

export function renderInferred(ontology: Ontology, reasoning: Reasoning): RenderedFinding[] {
  const r = (t: readonly [string, string, string]) => renderTriple(reasoning.store, t, ontology.prefixes);
  return reasoning.inferred().map((t) => {
    const d = reasoning.derivation(t)!;
    return { triple: r(t), rule: d.rule, premises: d.premises.map(r) };
  });
}

export function renderClashes(ontology: Ontology, reasoning: Reasoning): RenderedFinding[] {
  const r = (t: readonly [string, string, string]) => renderTriple(reasoning.store, t, ontology.prefixes);
  return reasoning.clashes.map((c) => ({ rule: c.rule, premises: c.premises.map(r) }));
}

import { createEvidence, type Evidence, type ToolScope } from "../../src/tools/index.ts";

export function evidenceFor(name: string): Evidence {
  const { ontology, reasoning } = reasonFixture(name);
  return createEvidence(ontology, reasoning);
}

export const FULL_SCOPE: ToolScope = { level: 3, showTechnical: true, named: new Set() };
