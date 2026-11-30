import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSourceMap, highlight } from "../../../src/reader/index.ts";

const text = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");
const lines = text.split("\n");
const NS = "http://analytical.platform.acme.org#";
/** 1-based number of the first line that starts with `prefix`. */
const lineStarting = (prefix: string, from = 1) => lines.findIndex((l, i) => i + 1 >= from && l.startsWith(prefix)) + 1;
/** 1-based number of the first line at or after `from` that ends a statement. */
const statementEnd = (from: number) => lines.findIndex((l, i) => i + 1 >= from && /\.\s*$/.test(l)) + 1;

describe("buildSourceMap", () => {
  const map = buildSourceMap(text);

  it("gives each top-level subject the lines of its statement", () => {
    const start = lineStarting(":PlatformService a owl:Class");
    expect(map.ranges.get(`${NS}PlatformService`)).toEqual([{ startLine: start, endLine: statementEnd(start) }]);
  });

  it("gives an IRI defined in several statements several ranges", () => {
    const first = lineStarting(":AcmeAnalyticalPlatform a owl:Thing");
    const second = lineStarting(":AcmeAnalyticalPlatform :hasPart");
    expect(map.ranges.get(`${NS}AcmeAnalyticalPlatform`)).toEqual([
      { startLine: first, endLine: statementEnd(first) },
      { startLine: second, endLine: second },
    ]);
  });

  it("maps a line to the subject it defines", () => {
    expect(map.lineIndex(lineStarting(":Dashboard a owl:Class ;"))).toBe(`${NS}Dashboard`);
  });

  it("keeps nested blank nodes in their enclosing statement", () => {
    const start = lineStarting(":PlatformResource a owl:Class");
    const cardinalityLine = lines.findIndex((l, i) => i + 1 > start && l.includes("owl:qualifiedCardinality")) + 1;
    expect(map.lineIndex(cardinalityLine)).toBe(`${NS}PlatformResource`);
    expect(map.ranges.get(`${NS}PlatformResource`)?.[0]?.endLine).toBe(statementEnd(start));
  });

  it("attributes no IRI to prefix lines, comments, blank lines and blank-node subjects", () => {
    expect(map.lineIndex(1)).toBeUndefined();
    expect(map.lineIndex(lineStarting("# The enum"))).toBeUndefined();
    expect(map.lineIndex(lineStarting("[] a owl:AllDifferent"))).toBeUndefined();
    expect(map.lineIndex(lines.findIndex((l) => l === "") + 1)).toBeUndefined();
  });

  it("resolves full IRIs and SPARQL-style prefixes", () => {
    const small = buildSourceMap("PREFIX ex: <http://ex.org/>\n<http://ex.org/A> a ex:C .\nex:B\n  a ex:C .\n");
    expect(small.ranges.get("http://ex.org/A")).toEqual([{ startLine: 2, endLine: 2 }]);
    expect(small.ranges.get("http://ex.org/B")).toEqual([{ startLine: 3, endLine: 4 }]);
  });

  it("returns an empty map for text the lexer cannot read", () => {
    const broken = buildSourceMap(':a :b "unterminated .\n');
    expect(broken.ranges.size).toBe(0);
  });
});

describe("highlight", () => {
  it("covers every line exactly, so the joined spans are the file text", () => {
    const spans = highlight(text);
    expect(spans.length).toBe(lines.length);
    expect(spans.map((line) => line.map((s) => s.text).join("")).join("\n")).toBe(text);
  });

  it("classifies keywords, names, IRIs, literals, punctuation and comments", () => {
    const [line1, line2] = highlight('@prefix : <http://x#> .\n:a a :B ; # note\n  :p "v"@en .');
    expect(line1!.filter((s) => s.cls).map((s) => [s.text, s.cls])).toEqual([
      ["@prefix", "keyword"],
      [":", "name"],
      ["<http://x#>", "iri"],
      [".", "punct"],
    ]);
    expect(line2!.filter((s) => s.cls).map((s) => s.cls)).toEqual(["name", "keyword", "name", "punct", "comment"]);
  });

  it("splits a multi-line literal over its lines", () => {
    const spans = highlight(':a :p """one\ntwo""" .');
    expect(spans[1]![0]).toEqual({ text: 'two"""', cls: "literal" });
  });

  it("falls back to plain lines when the lexer fails", () => {
    const spans = highlight(':a :b "unterminated .\nnext');
    expect(spans).toEqual([[{ text: ':a :b "unterminated .' }], [{ text: "next" }]]);
  });
});
