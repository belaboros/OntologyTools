// Spec 0023 FR-4 (AC-4), spec 0025: every shape gives edge-layouter the outline it is drawn with.
import { describe, expect, it } from "vitest";
import { layoutRules, outlinesOf } from "../../../src/layout/index.ts";
import { visibleGraph } from "../../../src/model/index.ts";
import { readOntology } from "../../../src/reader/index.ts";
import { c1, C, G, gridOf, gridTtl, individual, R, r1, W, withShapes } from "../../support/grids.ts";
import { VARIANT_B } from "../../support/guide.ts";

describe("outlinesOf", () => {
  const read = readOntology(gridTtl(`:K a owl:Class ; :level 1 .\n:E a owl:Class ; :level 1 ; rdfs:subClassOf <http://other.org/X> .\n${individual("F")}${individual("i")}`));
  if (!read.ok) throw new Error("parse");
  const { shapes } = VARIANT_B;
  const rules = layoutRules(VARIANT_B);
  const rect = (radius: number) => ({ kind: "rect", radius });
  const radiusOf = ({ outline }: { outline: { kind: string; cornerRadius?: number } }) => rect(outline.cornerRadius!);

  it("gives every shape the outline it is drawn with", () => {
    const choices = withShapes(gridOf(1));
    const of = outlinesOf(visibleGraph(read.graph, 4, { 1: { ...choices[1]!, made: [`${G}F`] } }), rules);
    expect(of(`${G}K`)).toEqual(radiusOf(shapes.class));
    expect(of(`${G}i`)).toEqual({ kind: "pill" });
    expect(of("http://other.org/X")).toEqual(radiusOf(shapes.external));
    expect(of(`${G}F`)).toEqual(radiusOf(shapes.frame));
    expect(of(W)).toEqual(radiusOf(shapes.frame));
    expect(of(c1)).toEqual(rect(shapes.grid.column.cornerRadius));
    expect(of(r1)).toEqual(rect(shapes.grid.row.cornerRadius));
    expect(of(C)).toEqual(radiusOf(shapes.class));
    expect(of(R)).toEqual(radiusOf(shapes.class));
  });
});
