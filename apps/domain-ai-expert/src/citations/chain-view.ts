// Chains rendered in the citation notation, ready for the browser and the Markdown export.
import { renderTriple, type Ontology, type Triple } from "../graph/index.ts";
import type { ChainNode, ClashChain, Reasoning } from "../reasoner/index.ts";

export interface RenderedChain {
  triple: string;
  kind: ChainNode["kind"];
  rule?: string;
  children: RenderedChain[];
  refutations?: { assumption: string; clash: RenderedClash }[];
}

export interface RenderedClash {
  rule: string;
  children: RenderedChain[];
  refutations?: { assumption: string; clash: RenderedClash }[];
}

type Render = (t: Triple) => string;

function refutationsOf(node: ChainNode | ClashChain, render: Render): RenderedChain["refutations"] {
  return node.refutations?.map((r) => ({ assumption: render(r.assumption), clash: clashView(r.clash, render) }));
}

function chainView(node: ChainNode, render: Render): RenderedChain {
  const out: RenderedChain = { triple: render(node.triple), kind: node.kind, children: node.children.map((c) => chainView(c, render)) };
  if (node.rule) out.rule = node.rule;
  const refutations = refutationsOf(node, render);
  if (refutations) out.refutations = refutations;
  return out;
}

function clashView(c: ClashChain, render: Render): RenderedClash {
  const out: RenderedClash = { rule: c.rule, children: c.children.map((n) => chainView(n, render)) };
  const refutations = refutationsOf(c, render);
  if (refutations) out.refutations = refutations;
  return out;
}

export function renderer(ontology: Ontology, reasoning: Reasoning): Render {
  return (t) => renderTriple(reasoning.store, t, ontology.prefixes);
}

export function renderChain(ontology: Ontology, reasoning: Reasoning, node: ChainNode): RenderedChain {
  return chainView(node, renderer(ontology, reasoning));
}

export function renderClash(ontology: Ontology, reasoning: Reasoning, clash: ClashChain): RenderedClash {
  return clashView(clash, renderer(ontology, reasoning));
}
