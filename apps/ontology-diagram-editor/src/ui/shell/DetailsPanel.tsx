// The details panel (FR-21): the selected shape or edge (its defining element) with its effective
// level (spec 0002 FR-5), a list of several selected shapes whose entries show their details
// (spec 0002 FR-17), or the ontology with its undrawn properties, each of which can be selected.
import { useState } from "preact/hooks";
import { levelLabel, selectedNodeKeys, type DiagramGraph, type ElementDetails, type Fact, type Literal, type Selection, type SourceRange } from "../../session/index.ts";

export interface DetailsPanelProps {
  graph: DiagramGraph;
  selection: Selection | undefined;
  onSelect: (selection: Selection) => void;
}

const literalText = (l: Literal) => (l.language ? `"${l.value}"@${l.language}` : `"${l.value}"`);

function Facts({ title, facts }: { title: string; facts: Fact[] }) {
  if (!facts.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <dl>
        {facts.map((f, i) => (
          <div key={i} class="fact">
            <dt title={f.predicate}>{f.predicateLabel}</dt>
            <dd title={f.valueIri}>{f.language ? `${f.value} @${f.language}` : f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Effective level (FR-1): the element's level value, else 4. */
const levelText = (graph: DiagramGraph, iri: string) => {
  const [n, name] = levelLabel(graph.levels.get(iri) ?? 4).split(": ");
  return `Level ${n} (${name})`;
};

function Element({ graph, details, heading }: { graph: DiagramGraph; details: ElementDetails; heading?: string | undefined }) {
  return (
    <div>
      {heading ? <h2>{heading}</h2> : null}
      <p class="iri">{details.iri}</p>
      <p class="level">{levelText(graph, details.iri)}</p>
      {details.labels.length ? <p class="labels">{details.labels.map(literalText).join(", ")}</p> : null}
      <Facts title="Annotations" facts={details.annotations} />
      <Facts title="Data values" facts={details.dataValues} />
      {details.undrawn.length ? (
        <section>
          <h3>Not drawn</h3>
          <ul class="undrawn">
            {details.undrawn.map((text, i) => (
              <li key={i}>
                <code>{text}</code>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function OntologyPanel({ graph, onSelect }: Omit<DetailsPanelProps, "selection">) {
  const o = graph.ontology;
  return (
    <div>
      <h2>Ontology</h2>
      {o.iri ? <p class="iri">{o.iri}</p> : null}
      {o.labels.length ? <p class="labels">{o.labels.map(literalText).join(", ")}</p> : null}
      <Facts title="Annotations" facts={o.annotations} />
      {o.undrawnProperties.length ? (
        <section>
          <h3>Object properties not drawn (no named domain and range)</h3>
          <ul>
            {o.undrawnProperties.map((iri) => (
              <li key={iri} class="undrawn-property" title={iri} onClick={() => onSelect({ kind: "element", key: iri })}>
                {graph.details.get(iri)?.labels[0]?.value ?? iri}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** The IRI whose details a selection shows: one shape's own IRI, an edge's defining element. */
export function detailsKey(graph: DiagramGraph, selection: Selection | undefined): string | undefined {
  if (!selection || selection.kind === "ontology") return undefined;
  if (selection.kind === "edge") return graph.edges.find((e) => e.key === selection.key)?.definedBy;
  if (selection.kind === "nodes") return selection.keys.length === 1 ? selection.keys[0] : undefined;
  return selection.key;
}

/** Source ranges of every selected shape, or of the selected edge's or element's definition (FR-17). */
export function highlightedRanges(graph: DiagramGraph, selection: Selection | undefined): SourceRange[] {
  const nodes = selectedNodeKeys(selection);
  const keys = nodes.length ? nodes : [detailsKey(graph, selection)].filter((k) => k !== undefined);
  return keys.flatMap((key) => graph.ranges.get(key) ?? []);
}

function KeyDetails({ graph, iri, heading }: { graph: DiagramGraph; iri: string; heading?: string | undefined }) {
  const details = graph.details.get(iri);
  if (!details) return <p class="iri">{iri} (not declared in this file)</p>;
  return <Element graph={graph} details={details} heading={heading} />;
}

/** Several selected shapes: their labels; clicking one shows its details below, the selection stays. */
function SelectionList({ graph, keys }: { graph: DiagramGraph; keys: string[] }) {
  const [shown, setShown] = useState<string | undefined>(undefined);
  const label = (key: string) => graph.nodes.find((n) => n.key === key)?.label ?? key;
  return (
    <div>
      <h2>{keys.length} shapes selected</h2>
      <ul class="selection-list">
        {keys.map((key) => (
          <li key={key} title={key} class={key === shown ? "shown" : undefined} onClick={() => setShown(key)}>
            {label(key)}
          </li>
        ))}
      </ul>
      {shown && keys.includes(shown) ? <KeyDetails graph={graph} iri={shown} /> : null}
    </div>
  );
}

export function DetailsPanel({ graph, selection, onSelect }: DetailsPanelProps) {
  const nodes = selectedNodeKeys(selection);
  const key = detailsKey(graph, selection);
  const edge = selection?.kind === "edge" ? graph.edges.find((e) => e.key === selection.key) : undefined;
  let body;
  if (nodes.length > 1) body = <SelectionList graph={graph} keys={nodes} />;
  else if (key) body = <KeyDetails graph={graph} iri={key} heading={edge ? `Edge: ${edge.label || edge.kind}` : undefined} />;
  else body = <OntologyPanel graph={graph} onSelect={onSelect} />;
  return (
    <aside class="details" aria-label="Details">
      {body}
    </aside>
  );
}
