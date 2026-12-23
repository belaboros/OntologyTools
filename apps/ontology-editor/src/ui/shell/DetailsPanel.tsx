// The details panel (FR-21): the selected shape or edge (its defining element) with its effective
// level (spec 0002 FR-5), a list of several selected shapes whose entries show their details
// (spec 0002 FR-17), or the ontology with its undrawn properties, each of which can be selected.
// An element lists its hasValue restrictions with their level or a hint (spec 0004 FR-10); a
// selected value edge also shows its property, value, restricted element and level (FR-8). One selected
// shape also gets the frame and grid controls (spec 0019, spec 0021), and a selected dot lists its links.
// A selected arrow gets the reset of its connection points (spec 0023).
import { useState } from "preact/hooks";
import { levelLabel, selectedNodeKeys, type CrossingPanel, type DiagramEdge, type DiagramGraph, type ElementDetails, type Fact, type FramePanel, type GridPanel, type Level, type Literal, type Selection, type SourceRange, type ValueRestriction } from "../../session/index.ts";
import { ConnectionSection, type ConnectionSectionProps } from "./ConnectionSection.tsx";
import { CrossingDetails } from "./CrossingDetails.tsx";
import { GridSection, type GridCommands } from "./GridSection.tsx";
import { FrameSection, type FrameCommands } from "./FrameSection.tsx";

export interface DetailsPanelProps {
  graph: DiagramGraph;
  selection: Selection | undefined;
  onSelect: (selection: Selection) => void;
  /** The frame controls of the one selected shape, if there are any (spec 0019). */
  frame?: (FrameCommands & { panel: FramePanel }) | undefined;
  /** The grid controls of the one selected shape, if there are any (spec 0021). */
  grid?: (GridCommands & { panel: GridPanel }) | undefined;
  /** The links of the selected dot. */
  crossing?: CrossingPanel | undefined;
  /** The connection points of the selected arrow (spec 0023). */
  connection?: ConnectionSectionProps | undefined;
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

/** `Level N (name)` of a level. */
const levelName = (level: Level) => {
  const [n, name] = levelLabel(level).split(": ");
  return `Level ${n} (${name})`;
};

/** Effective level (FR-1): the element's level value, else 4. */
const levelText = (graph: DiagramGraph, iri: string) => levelName(graph.levels.get(iri) ?? 4);

const DRAW_HINT = "Not drawn. Add a level value to this restriction (e.g. :level 1) to draw it.";

/** hasValue edge candidates of an element (spec 0004 FR-10): drawn ones with their level, others with a hint. */
function ValueRestrictions({ restrictions }: { restrictions: ValueRestriction[] }) {
  if (!restrictions.length) return null;
  return (
    <section class="value-restrictions">
      <h3>hasValue restrictions</h3>
      <ul>
        {restrictions.map((r) => (
          <li key={`${r.property} ${r.value}`} title={`${r.property} value ${r.value}`}>
            <span class="value-restriction-text">{`${r.propertyLabel} value ${r.valueLabel}`}</span>{" "}
            {r.level ? <span class="value-restriction-level">{levelName(r.level)}</span> : <span class="value-restriction-hint">{DRAW_HINT}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The facts of a selected value edge (spec 0004 FR-8). */
function ValueEdgeFacts({ graph, edge }: { graph: DiagramGraph; edge: DiagramEdge }) {
  const label = (iri: string) => graph.nodes.find((n) => n.key === iri)?.label ?? iri;
  const restriction = graph.details.get(edge.source)?.valueRestrictions.find((r) => r.property === edge.predicate && r.value === edge.target);
  const property = restriction?.propertyLabel ?? edge.predicate;
  const rows: [string, string, string | undefined][] = [
    ["Property", property, edge.predicate],
    ["Value", label(edge.target), edge.target],
    ["Restricted element", label(edge.source), edge.source],
    ["Restriction level", edge.restrictionLevel ? levelName(edge.restrictionLevel) : "", undefined],
  ];
  return (
    <section class="value-edge">
      <dl>
        {rows.map(([term, value, iri]) => (
          <div key={term} class="fact">
            <dt>{term}</dt>
            <dd title={iri}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Element({ graph, details, heading }: { graph: DiagramGraph; details: ElementDetails; heading?: string | undefined }) {
  return (
    <div>
      {heading ? <h2>{heading}</h2> : null}
      <p class="iri">{details.iri}</p>
      <p class="level">{levelText(graph, details.iri)}</p>
      {details.labels.length ? <p class="labels">{details.labels.map(literalText).join(", ")}</p> : null}
      <Facts title="Annotations" facts={details.annotations} />
      <Facts title="Data values" facts={details.dataValues} />
      <ValueRestrictions restrictions={details.valueRestrictions} />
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

function OntologyPanel({ graph, onSelect }: Pick<DetailsPanelProps, "graph" | "onSelect">) {
  const o = graph.ontology;
  return (
    <div>
      <h2>Ontology</h2>
      {o.iri ? <p class="iri">{o.iri}</p> : null}
      {o.labels.length ? <p class="labels">{o.labels.map(literalText).join(", ")}</p> : null}
      <Facts title="Annotations" facts={o.annotations} />
      {o.undrawnProperties.length ? (
        <section>
          <h3>Object properties not drawn (a property needs a domain and a range that are named classes or unions of named classes)</h3>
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
  if (!selection || selection.kind === "ontology" || selection.kind === "crossing") return undefined;
  if (selection.kind === "edge") return graph.edges.find((e) => e.key === selection.key)?.definedBy;
  if (selection.kind === "nodes") return selection.keys.length === 1 ? selection.keys[0] : undefined;
  return selection.key;
}

/**
 * Source ranges of every selected shape, or of the selected edge's or element's definition (FR-17); for a
 * selected dot, those of its `links` as for an arrow (spec 0021 FR-5).
 */
export function highlightedRanges(graph: DiagramGraph, selection: Selection | undefined, links: readonly DiagramEdge[] = []): SourceRange[] {
  if (selection?.kind === "crossing") return [...new Set(links.map((e) => e.definedBy))].flatMap((key) => graph.ranges.get(key) ?? []);
  const nodes = selectedNodeKeys(selection);
  const keys = nodes.length ? nodes : [detailsKey(graph, selection)].filter((k) => k !== undefined);
  return keys.flatMap((key) => graph.ranges.get(key) ?? []);
}

function KeyDetails({ graph, iri, heading }: { graph: DiagramGraph; iri: string; heading?: string | undefined }) {
  const details = graph.details.get(iri);
  if (!details) return <p class="iri">{iri} (not declared in this file)</p>;
  return <Element graph={graph} details={details} heading={heading} />;
}

/** A selected edge: its heading, value-edge facts when it is one, then its defining element. */
function EdgeDetails({ graph, edge }: { graph: DiagramGraph; edge: DiagramEdge }) {
  const heading = `Edge: ${edge.label || edge.kind}`;
  if (edge.kind !== "value") return <KeyDetails graph={graph} iri={edge.definedBy} heading={heading} />;
  return (
    <div>
      <h2>{heading}</h2>
      <ValueEdgeFacts graph={graph} edge={edge} />
      <KeyDetails graph={graph} iri={edge.definedBy} />
    </div>
  );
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

export function DetailsPanel({ graph, selection, onSelect, frame, grid, crossing, connection }: DetailsPanelProps) {
  const nodes = selectedNodeKeys(selection);
  const key = detailsKey(graph, selection);
  const edge = selection?.kind === "edge" ? graph.edges.find((e) => e.key === selection.key) : undefined;
  let body;
  if (crossing) body = <CrossingDetails panel={crossing} onSelect={onSelect} />;
  else if (nodes.length > 1) body = <SelectionList graph={graph} keys={nodes} />;
  else if (edge) body = <EdgeDetails graph={graph} edge={edge} />;
  else if (key) body = <KeyDetails graph={graph} iri={key} />;
  else body = <OntologyPanel graph={graph} onSelect={onSelect} />;
  return (
    <aside class="details" aria-label="Details">
      {body}
      {frame ? <FrameSection {...frame} /> : null}
      {grid ? <GridSection {...grid} /> : null}
      {connection ? <ConnectionSection {...connection} /> : null}
    </aside>
  );
}
