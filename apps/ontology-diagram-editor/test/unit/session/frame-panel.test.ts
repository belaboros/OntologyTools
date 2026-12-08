// Spec 0019 FR-1, FR-3 - FR-5, FR-7: what the frame section of the details panel says.
import { describe, expect, it } from "vitest";
import { convertToFrame, framePanel, openSession, select, setMember, type SessionState } from "../../../src/session/index.ts";
import { A, B, C, LONE, openAt, options, visit, X, Y } from "./frame-helpers.ts";
import { makeGreyGrid, makeGrid, openGrid } from "./grid-helpers.ts";
import { c1, G, individual, r1, VIA, W } from "../../support/grids.ts";

const panelOf = (s: SessionState, ...keys: string[]) => framePanel(select(s, { kind: "nodes", keys }));
const entry = (s: SessionState, frame: string, member: string) => panelOf(s, frame)!.members.find((m) => m.key === member);

describe("framePanel", () => {
  it("a shape with and without links (FR-1)", async () => {
    const s = await openAt(1);
    expect(panelOf(s, A)).toEqual({ key: A, isFrame: false, convert: { enabled: true }, members: [] });
    expect(panelOf(s, LONE)!.convert).toEqual({ enabled: false, reason: "No other shape has a link to Lone at this level." });
  });

  it("only for exactly one visible shape", async () => {
    const s = await openAt(1);
    expect(panelOf(s, A, B)).toBeUndefined();
    expect(panelOf(s, Y)).toBeUndefined();
    expect(framePanel(select(s, undefined))).toBeUndefined();
    expect(framePanel(select(s, { kind: "element", key: A }))).toBeUndefined();
  });

  it("lists the linked shapes of the level, by label", async () => {
    const s = convertToFrame(await openAt(1), A, options);
    expect(panelOf(s, A)!.members).toEqual(["B", "C", "X"].map((label) => ({ key: `http://x#${label}`, label, relations: ["subclass"], inside: false, enabled: true })));
    expect(panelOf(await visit(s, 3), A)!.members.map((m) => m.label)).toEqual(["B", "C", "X", "Y"]);
  });

  it("AC-4 reasons", async () => {
    let s = setMember(convertToFrame(await openAt(1), B, options), { frame: B, member: C, inside: true }, options);
    s = setMember(convertToFrame(s, A, options), { frame: A, member: B, inside: true }, options);
    expect(entry(s, A, C)).toMatchObject({ inside: false, enabled: false, reason: "In the frame B." });
    expect(entry(s, B, A)).toMatchObject({ relations: ["superclass"], inside: false, enabled: false, reason: "Contains this frame." });
    expect(entry(s, A, B)).toMatchObject({ inside: true, enabled: true });
  });

  it("AC-7 names the defining level", async () => {
    let s = setMember(convertToFrame(await openAt(2), A, options), { frame: A, member: B, inside: true }, options);
    s = setMember(await visit(s, 3), { frame: A, member: C, inside: true }, options);
    expect(panelOf(s, A)!.convert).toEqual({ enabled: false, reason: "Defined at level 2 (basic)." });
    expect(entry(s, A, B)).toMatchObject({ inside: true, enabled: false, reason: "Defined at level 2 (basic)." });
    expect(entry(s, A, C)).toEqual({ key: C, label: "C", relations: ["subclass"], inside: true, enabled: true });
    expect(entry(s, A, X)).toMatchObject({ inside: false, enabled: true });
    expect(panelOf(await visit(s, 2), A)!.convert).toEqual({ enabled: true });
  });

  it("AC-5 hidden relations are listed", async () => {
    const text = `@prefix : <http://x#> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:level a owl:AnnotationProperty .
:p a owl:ObjectProperty ; rdfs:label "made by" ; rdfs:domain :A ; rdfs:range :B ; :level 1 .
:q a owl:ObjectProperty ; rdfs:label "makes" ; rdfs:domain :B ; rdfs:range :A ; :level 1 .
:A a owl:Class ; :level 1 ; rdfs:subClassOf [ a owl:Restriction ; owl:onProperty :p ; owl:someValuesFrom :B ] , [ a owl:Restriction ; owl:onProperty :p ; owl:hasValue :x ; :level 1 ] .
:B a owl:Class ; :level 1 ; rdfs:subClassOf :A , [ a owl:Restriction ; owl:onProperty :q ; owl:allValuesFrom :A ] .
:x a owl:NamedIndividual , :A ; :level 1 .
`;
    let s = convertToFrame(await openSession({ path: "x", text }, options), A, options);
    for (const member of [B, "http://x#x"]) s = setMember(s, { frame: A, member, inside: true }, options);
    expect([...entry(s, A, B)!.relations].sort()).toEqual(["made by some →", "made by →", "subclass", "← makes", "← makes only"].sort());
    expect([...entry(s, A, "http://x#x")!.relations].sort()).toEqual(["instance", "made by value →"]);
    expect(Object.keys(s.levels[1]!.layout.edges)).toEqual([]);
  });
});

describe("AC-12 reasons for bars and grids (spec 0021 FR-12)", () => {
  const P = `${G}P`;
  const IN_P = `${VIA}${individual("P")}:P :hosts :W , :c1 .\n`;

  it("a grid and its bars can't become frames", async () => {
    const s = makeGrid(await openGrid(1));
    expect(panelOf(s, W)).toEqual({ key: W, isFrame: false, convert: { enabled: false, reason: "W is a grid." }, members: [] });
    expect(panelOf(s, c1)!.convert).toEqual({ enabled: false, reason: "A column of the grid W." });
    expect(panelOf(s, r1)!.convert).toEqual({ enabled: false, reason: "A row of the grid W." });
  });

  it("a grid can be ticked in a frame, a bar can't", async () => {
    const s = convertToFrame(makeGrid(await openGrid(1, IN_P)), P, options);
    expect(entry(s, P, W)).toMatchObject({ inside: false, enabled: true });
    expect(entry(s, P, c1)).toMatchObject({ inside: false, enabled: false, reason: "A column of the grid W." });
  });

  it("a shape that becomes a bar only at a more detailed level", async () => {
    const late = `${VIA}${individual("P")}:late a owl:ObjectProperty ; rdfs:label "late" ; :level 4 .\n${individual("c9", "C")}:P :hosts :c9 .\n:W :late :c9 .\n`;
    const s = convertToFrame(await visit(makeGrid(await openGrid(2, late)), 3), P, options);
    expect(entry(s, P, `${G}c9`)).toMatchObject({ enabled: false, reason: "A column of the grid W from level 4 (technical) on." });
    expect(panelOf(s, `${G}c9`)!.convert).toEqual({ enabled: false, reason: "A column of the grid W from level 4 (technical) on." });
  });
});

describe("AC-6 reasons for headings (spec 0022 FR-6)", () => {
  const F = `${G}F`;
  const GC = `${G}C`;
  const IN_F = `${VIA}${individual("F")}:F :hosts :C , :W .\n`;

  it("AC-6 names the grid", async () => {
    const made = convertToFrame(makeGrid(await openGrid(2, IN_F)), F, options);
    for (const level of [2, 3, 4] as const) {
      const s = await visit(made, level);
      expect(panelOf(s, GC)!.convert).toEqual({ enabled: false, reason: "A heading of the grid W." });
      expect(entry(s, F, GC)).toMatchObject({ inside: false, enabled: false, reason: "A heading of the grid W." });
    }
  });

  it("AC-6 after grey text", async () => {
    const s = convertToFrame(makeGreyGrid(await openGrid(2, IN_F)), F, options);
    expect(panelOf(s, GC)!.convert).toEqual({ enabled: true });
    expect(entry(s, F, GC)).toMatchObject({ inside: false, enabled: true });
  });
});
