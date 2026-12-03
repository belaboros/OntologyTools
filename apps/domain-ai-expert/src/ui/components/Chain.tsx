// A derivation tree: every inner node names its rule, every leaf is a stated triple (FR-8).
import type { ChainDto, ClashDto } from "../../api/index.ts";

function Refutations({ items }: { items: NonNullable<ChainDto["refutations"]> }) {
  return (
    <ul class="refutations">
      {items.map((r) => (
        <li key={r.assumption}>
          assuming <code>{r.assumption}</code> leads to a contradiction: <ClashView clash={r.clash} />
        </li>
      ))}
    </ul>
  );
}

function Node({ node }: { node: ChainDto }) {
  return (
    <li data-kind={node.kind}>
      <code>{node.triple}</code>
      {node.rule ? <span class="rule">{node.rule}</span> : <span class="kind">{node.kind}</span>}
      {node.children.length > 0 && <ChainList nodes={node.children} />}
      {node.refutations && <Refutations items={node.refutations} />}
    </li>
  );
}

function ChainList({ nodes }: { nodes: ChainDto[] }) {
  return (
    <ul>
      {nodes.map((n, i) => (
        <Node key={`${i}:${n.triple}`} node={n} />
      ))}
    </ul>
  );
}

export function ChainView({ chain }: { chain: ChainDto }) {
  return (
    <div class="chain" data-testid="chain">
      <ChainList nodes={[chain]} />
    </div>
  );
}

export function ClashView({ clash }: { clash: ClashDto }) {
  return (
    <div class="chain clash" data-testid="chain">
      <span class="rule">{clash.rule}</span>
      <ChainList nodes={clash.children} />
      {clash.refutations && <Refutations items={clash.refutations} />}
    </div>
  );
}
