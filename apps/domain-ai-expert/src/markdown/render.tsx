// An mdast tree rendered straight to Preact elements: nothing becomes an HTML string, so model text cannot
// inject markup (ADR-0005). Raw HTML shows as text, only http(s) and mailto links are kept, images show
// their alt text, and every slot sentinel in text is replaced by the caller's renderSlot(n).
import { Fragment, type ComponentChild, type VNode } from "preact";
import { useMemo } from "preact/hooks";
import type { Nodes, Parents, Root, Table } from "mdast";
import { parse } from "./parse.ts";

export type RenderSlot = (i: number) => ComponentChild;

interface Ctx {
  slot: RenderSlot;
  defs: Map<string, string>;
  /** Inside a tight list item: paragraphs render without <p>. */
  tight: boolean;
  /** Inside phrasing content (paragraph, heading, cell, emphasis, link). */
  inline: boolean;
}

const SLOT = /(\d+)/g;
const SAFE_URL = /^(https?|mailto):/i;
const HAS_SLOT = /\uE000/;

/** Text with each slot sentinel replaced by the caller's chip. */
function withChips(text: string, ctx: Ctx, onlySlots = false): ComponentChild[] {
  const out: ComponentChild[] = [];
  let at = 0;
  for (const m of text.matchAll(SLOT)) {
    if (m.index > at && !onlySlots) out.push(text.slice(at, m.index));
    out.push(<Fragment key={`s${m[1]}`}>{ctx.slot(Number(m[1]))}</Fragment>);
    at = m.index + m[0].length;
  }
  if (at < text.length && !onlySlots) out.push(text.slice(at));
  return out;
}

function kids(node: Parents, ctx: Ctx): ComponentChild[] {
  return node.children.map((child, i) => <Fragment key={i}>{renderNode(child, ctx)}</Fragment>);
}

const phrasing = (node: Parents, ctx: Ctx) => kids(node, { ...ctx, inline: true });
const flow = (node: Parents, ctx: Ctx) => kids(node, { ...ctx, inline: false, tight: false });

function link(url: string, content: ComponentChild[], ctx: Ctx): ComponentChild {
  if (!SAFE_URL.test(url) || HAS_SLOT.test(url)) return [...content, ...withChips(url, ctx, true)];
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {content}
    </a>
  );
}

function table(node: Table, ctx: Ctx): ComponentChild {
  const [head, ...body] = node.children;
  const row = (r: Table["children"][number], Cell: "th" | "td") =>
    r.children.map((cell, i) => (
      <Cell key={i} style={node.align?.[i] ? { textAlign: node.align[i] } : undefined}>
        {phrasing(cell, ctx)}
      </Cell>
    ));
  return (
    <div class="table-scroll">
      <table>
        {head && (
          <thead>
            <tr>{row(head, "th")}</tr>
          </thead>
        )}
        <tbody>
          {body.map((r, i) => (
            <tr key={i}>{row(r, "td")}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Renderers = { [K in Nodes["type"]]?: (node: Extract<Nodes, { type: K }>, ctx: Ctx) => ComponentChild };

const RENDER: Renderers = {
  root: (n, c) => flow(n, c),
  paragraph: (n, c) => (c.tight ? phrasing(n, c) : <p>{phrasing(n, c)}</p>),
  heading: (n, c) => {
    const H = `h${n.depth}` as "h1";
    return <H>{phrasing(n, c)}</H>;
  },
  thematicBreak: () => <hr />,
  blockquote: (n, c) => <blockquote>{flow(n, c)}</blockquote>,
  list: (n, c) => {
    const items = kids(n, { ...c, inline: false, tight: !n.spread });
    return n.ordered ? <ol start={n.start ?? undefined}>{items}</ol> : <ul>{items}</ul>;
  },
  listItem: (n, c) => <li>{kids(n, { ...c, tight: c.tight && !n.spread })}</li>,
  html: (n, c) => (c.inline ? withChips(n.value, c) : <p>{withChips(n.value, c)}</p>),
  code: (n, c) => (
    <pre>
      <code class={n.lang ? `language-${n.lang}` : undefined}>{withChips(n.value, c)}</code>
    </pre>
  ),
  definition: () => null,
  text: (n, c) => withChips(n.value, c),
  emphasis: (n, c) => <em>{phrasing(n, c)}</em>,
  strong: (n, c) => <strong>{phrasing(n, c)}</strong>,
  inlineCode: (n, c) => <code>{withChips(n.value, c)}</code>,
  break: () => <br />,
  link: (n, c) => link(n.url, phrasing(n, c), c),
  linkReference: (n, c) => {
    const url = c.defs.get(n.identifier);
    return url === undefined ? phrasing(n, c) : link(url, phrasing(n, c), c);
  },
  image: (n, c) => [...withChips(n.alt ?? "", c), ...withChips(n.url, c, true)],
  imageReference: (n, c) => withChips(n.alt ?? "", c),
  table: (n, c) => table(n, c),
};

function renderNode(node: Nodes, ctx: Ctx): ComponentChild {
  const render = RENDER[node.type] as ((n: Nodes, c: Ctx) => ComponentChild) | undefined;
  if (render) return render(node, ctx);
  if ("children" in node) return kids(node, ctx);
  return "value" in node ? withChips(node.value, ctx) : null;
}

function definitions(node: Nodes, into = new Map<string, string>()): Map<string, string> {
  if (node.type === "definition") into.set(node.identifier, node.url);
  if ("children" in node) for (const child of node.children) definitions(child, into);
  return into;
}

export function renderTree(tree: Root, renderSlot: RenderSlot): ComponentChild {
  return renderNode(tree, { slot: renderSlot, defs: definitions(tree), tight: false, inline: false });
}

export function MarkdownView({ text, renderSlot, class: cls }: { text: string; renderSlot: RenderSlot; class?: string }): VNode {
  const tree = useMemo(() => parse(text), [text]);
  return <div class={cls ? `markdown ${cls}` : "markdown"}>{renderTree(tree, renderSlot)}</div>;
}
