// Renders notation expressions: for display with the file's prefixes, or in a canonical, prefix-free
// form (union, intersection and oneOf members sorted) that decides structural equality.
import type { Expr } from "./expr.ts";
import { literalParts, RDF_TYPE, STANDARD_PREFIXES, XSD } from "./vocab.ts";

export interface RenderStyle {
  prefixes: Readonly<Record<string, string>>;
  canonical: boolean;
}

const LOCAL_NAME = /^[A-Za-z_][\w\-.]*$/;

function prefixed(iri: string, prefixes: Readonly<Record<string, string>>): string {
  const all = Object.entries({ ...STANDARD_PREFIXES, ...prefixes }).sort((a, b) => b[1].length - a[1].length);
  for (const [prefix, ns] of all) {
    if (!ns || !iri.startsWith(ns)) continue;
    const local = iri.slice(ns.length);
    if (local === "" || (LOCAL_NAME.test(local) && !local.endsWith("."))) return `${prefix}:${local}`;
  }
  return `<${iri}>`;
}

function renderIri(iri: string, style: RenderStyle): string {
  return style.canonical ? iri : prefixed(iri, style.prefixes);
}

function renderLiteral(term: string, style: RenderStyle): string {
  const { text, lang, datatype } = literalParts(term);
  const quoted = JSON.stringify(text);
  if (lang) return `${quoted}@${lang.toLowerCase()}`;
  if (datatype && datatype !== XSD.string) return `${quoted}^^${renderIri(datatype, style)}`;
  return quoted;
}

function items(list: readonly Expr[], style: RenderStyle, sorted: boolean): string[] {
  const rendered = list.map((e) => renderExpr(e, style));
  return sorted && style.canonical ? rendered.sort() : rendered;
}

function renderRestriction(e: Extract<Expr, { kind: "restriction" }>, style: RenderStyle): string {
  const head = `${renderExpr(e.prop, style)} ${e.op}`;
  const count = e.n === undefined ? "" : ` ${e.n}`;
  const filler = e.filler === undefined ? "" : ` ${renderExpr(e.filler, style)}`;
  return `(${head}${count}${filler})`;
}

export function renderExpr(e: Expr, style: RenderStyle): string {
  switch (e.kind) {
    case "iri": return renderIri(e.iri, style);
    case "literal": return renderLiteral(e.term, style);
    case "fresh": return `_:${e.name}`;
    case "restriction": return renderRestriction(e, style);
    case "nary": return `(${items(e.items, style, true).join(` ${e.op} `)})`;
    case "oneOf": return `{${items(e.items, style, true).join(", ")}}`;
    case "not": return `(not ${renderExpr(e.item, style)})`;
    case "inverse": return `(inverse ${renderExpr(e.prop, style)})`;
    case "list": return `(${items(e.items, style, false).join(" ")})`;
    default: return "[]";
  }
}

export function renderPredicate(e: Expr, style: RenderStyle): string {
  return e.kind === "iri" && e.iri === RDF_TYPE ? "a" : renderExpr(e, style);
}
