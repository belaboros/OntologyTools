// Spec 0019 FR-7 - FR-9 in the session: frames across levels.
import { describe, expect, it } from "vitest";
import { applyEdit, convertToFrame, convertToShape, currentLayout, isUnsaved, layoutText, openSession, reloadSession, setMember, showLevel, unsavedLevels, visibleAt, type Level, type LevelFiles, type SessionState } from "../../../src/session/index.ts";
import { serializeLayout } from "../../../src/codec/index.ts";
import { moveNodes } from "../../../src/layout/index.ts";
import { RULES } from "../../support/guide.ts";
import { A, B, C, frames as framesAt, LONE, openAt, options, parents, ttl, visit, X, Y } from "./frame-helpers.ts";
import { plainContext } from "../../support/edits.ts";

const N = "http://x#";
const box = (x: number, y: number, w = 100, h = 50) => ({ x, y, w, h });

describe("contradicting files (FR-9)", () => {
  it("AC-9 contradicting files", async () => {
    const nodes = { [`${N}A`]: box(0, 0, 300, 200), [`${N}B`]: box(500, 0, 300, 200), [`${N}C`]: box(0, 400) };
    const frames = [`${N}A`, `${N}B`];
    const files = {
      2: serializeLayout({ nodes: { ...nodes, [`${N}X`]: box(520, 20) }, edges: {}, frames: [`${N}B`] }, { made: [`${N}B`], members: { [`${N}B`]: [`${N}X`] } }),
      3: serializeLayout({ nodes: { ...nodes, [`${N}X`]: box(20, 20) }, edges: {}, frames }, { made: [`${N}A`], members: { [`${N}A`]: [`${N}X`] } }),
    };
    const s = await showLevel(await openSession({ path: "x", text: ttl, files }, options), 3, options);
    expect(visibleAt(s).frames.parent.get(`${N}X`)).toBe(`${N}B`);
    const conflict = s.banners.find((b) => b.kind === "frame-conflict");
    expect(conflict).toEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): X left the frame A, because level 2 (basic) puts it in B" });
    expect(isUnsaved(s, 3)).toBe(true);
    expect(JSON.parse(layoutText(s, 3)).frames[`${N}A`]).toMatchObject({ made: true });
    expect(layoutText(s, 3)).not.toContain("members");
    expect(currentLayout(s).frames).toEqual(frames);
    const { [`${N}X`]: x, [`${N}B`]: b, [`${N}A`]: a } = currentLayout(s).nodes;
    expect(x!.x > b!.x && x!.x + x!.w < b!.x + b!.w && x!.y > b!.y && x!.y + x!.h < b!.y + b!.h).toBe(true);
    expect(a).toEqual(nodes[`${N}A`]);
  });
});

/** AC-7: frame A with member B made at level 2, C added at level 3; shows level 3. */
async function ac7() {
  let s = setMember(convertToFrame(await openAt(2), A, options), { frame: A, member: B, inside: true }, options);
  s = setMember(await visit(s, 3), { frame: A, member: C, inside: true }, options);
  return s;
}

describe("frames across levels (FR-7, FR-8)", () => {
  it("AC-7 levels", async () => {
    const s = await ac7();
    expect(([1, 2, 3, 4] as const).map((l) => parents(s, l))).toEqual([{}, { [B]: A }, { [B]: A, [C]: A }, { [B]: A, [C]: A }]);
    expect(framesAt(s, 1)).toEqual([]);
    // Inherited: no converting back and no unticking here.
    expect(convertToShape(s, A, options)).toBe(s);
    expect(setMember(s, { frame: A, member: B, inside: false }, options)).toBe(s);
    const moved = applyEdit(s, (l) => moveNodes(l, [A], 50, 50, plainContext(RULES)));
    expect(moved.levels[2]).toBe(s.levels[2]);
    expect(JSON.parse(layoutText(s, 3)).frames[A]).toMatchObject({ members: [C] });
    expect(JSON.parse(layoutText(s, 3)).frames[A].made).toBeUndefined();
    expect(JSON.parse(layoutText(s, 2)).frames[A]).toMatchObject({ made: true, members: [B] });
  });

  it("the more detailed levels that have a file change at once; the others when they are built", async () => {
    const start = await openAt(2, [2, 3]);
    expect(Object.keys(start.levels)).toEqual(["1", "2"]);
    const s = setMember(convertToFrame(start, A, options), { frame: A, member: B, inside: true }, options);
    expect(Object.keys(s.levels)).toEqual(["1", "2", "3"]);
    expect(s.levels[3]!.layout.frames).toEqual([A]);
    expect(s.levels[1]).toBe(start.levels[1]);
    expect(unsavedLevels(s)).toContain(3);
    const l4 = await visit(s, 4);
    expect(currentLayout(l4).frames).toEqual([A]);
  });

  it("AC-8 untick", async () => {
    const s = setMember(await visit(await ac7(), 2), { frame: A, member: B, inside: false }, options);
    expect(([2, 3, 4] as const).map((l) => parents(s, l))).toEqual([{}, { [C]: A }, { [C]: A }]);
  });

  it("AC-8 convert back", async () => {
    const s = convertToShape(await visit(await ac7(), 2), A, options);
    for (const l of [2, 3, 4] as const) {
      expect(framesAt(s, l)).toEqual([]);
      expect(parents(s, l)).toEqual({});
      expect(s.levels[l]?.layout.frames).toBeUndefined();
    }
    expect(s.banners.filter((b) => b.kind === "frame-conflict")).toEqual([]);
  });

  it("a frame made at level 2 that exists at level 3 becomes a level 2 frame; its level 3 members stay", async () => {
    let s = setMember(convertToFrame(await openAt(3), A, options), { frame: A, member: Y, inside: true }, options);
    s = convertToFrame(await visit(s, 2), A, options);
    expect(s.frames).toEqual({ 2: { made: [A], members: {} }, 3: { made: [], members: { [A]: [Y] } } });
    expect(isUnsaved(s, 3)).toBe(true);
    expect(s.banners.filter((b) => b.kind === "frame-conflict")).toEqual([]);
  });
});

describe("a change that contradicts a more detailed level (FR-9)", () => {
  it("AC-9 message", async () => {
    let s = setMember(convertToFrame(await openAt(3), A, options), { frame: A, member: X, inside: true }, options);
    s = setMember(convertToFrame(await visit(s, 2), B, options), { frame: B, member: X, inside: true }, options);
    for (const l of [2, 3, 4] as const) expect(parents(s, l)).toEqual({ [X]: B });
    expect(s.banners).toContainEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): X left the frame A, because level 2 (basic) puts it in B" });
    expect(framesAt(s, 3)).toContain(A);
    expect(isUnsaved(s, 2) && isUnsaved(s, 3)).toBe(true);
  });

  it("AC-9 message for a cycle", async () => {
    let s = setMember(convertToFrame(await openAt(3), B, options), { frame: B, member: A, inside: true }, options);
    s = setMember(convertToFrame(await visit(s, 2), A, options), { frame: A, member: B, inside: true }, options);
    for (const l of [2, 3, 4] as const) expect(parents(s, l)).toEqual({ [B]: A });
    expect(s.banners).toContainEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): A left the frame B, because level 2 (basic) puts B in A" });
  });
});

/** True if a shape's box touches the box of a frame at the shown level. */
function touches(s: SessionState, member: string, frame: string): boolean {
  const [m, f] = [currentLayout(s).nodes[member]!, currentLayout(s).nodes[frame]!];
  return m.x < f.x + f.w && f.x < m.x + m.w && m.y < f.y + f.h && f.y < m.y + m.h;
}

const inside = (s: SessionState, frame: string, ...members: string[]) => members.reduce((now, member) => setMember(now, { frame, member, inside: true }, options), s);
const open = (files: LevelFiles, level: Level, text = ttl) => openSession({ path: "x.owl.ttl", text, files }, options).then((s) => showLevel(s, level, options));

describe("a shape that is no member is drawn outside the frame (FR-6, FR-12)", () => {
  /** Only level 2 has a file, with B and C in A. */
  const level2 = async (): Promise<LevelFiles> => ({ 2: layoutText(inside(convertToFrame(await openAt(2, []), A, options), A, B, C), 2) });

  it("AC-8 at a level without a file, after an unsaved untick", async () => {
    const s = await visit(setMember(await open(await level2(), 2), { frame: A, member: B, inside: false }, options), 3);
    expect(parents(s, 3)).toEqual({ [C]: A });
    expect([touches(s, B, A), touches(s, C, A)]).toEqual([false, true]);
  });

  it("AC-12 at a level without a file, when the last link is gone", async () => {
    const s = await open(await level2(), 3, ttl.replace(":B a owl:Class ; rdfs:label \"B\" ; :level 1 ; rdfs:subClassOf :A", ":B a owl:Class ; rdfs:label \"B\" ; :level 1"));
    expect(parents(s, 3)).toEqual({ [C]: A });
    expect(touches(s, B, A)).toBe(false);
  });

  it("AC-13 at a level derived from a more detailed one with more members", async () => {
    let s = inside(convertToFrame(await openAt(1, [1, 3]), A, options), A, B);
    s = inside(await visit(s, 3), A, C);
    const derived = await open({ 1: layoutText(s, 1), 3: layoutText(s, 3) }, 2);
    expect(parents(derived, 2)).toEqual({ [B]: A });
    expect(touches(derived, C, A)).toBe(false);
  });

  it.each([2, 3] as const)("AC-12 when the frame in between is gone: level %i", async (level) => {
    // Lone stays in A, B is in A, and Z is in B only; without B, Z has no link to A.
    const nested = ttl.replace(":Lone a owl:Class ; rdfs:label \"Lone\" ; :level 1", ":Lone a owl:Class ; rdfs:label \"Lone\" ; :level 1 ; rdfs:subClassOf :B");
    const start = await openAt(2, [], nested);
    const s = inside(convertToFrame(inside(convertToFrame(start, A, options), A, B, C), B, options), B, LONE);
    const files = { 2: layoutText(s, 2) };
    const withoutB = nested.replace(/^:B .*\n/m, "").replaceAll(" , :B", "").replace(" ; rdfs:subClassOf :B", "");
    const opened = await open(files, level, withoutB);
    expect(parents(opened, level)).toEqual({ [C]: A });
    expect(touches(opened, LONE, A)).toBe(false);
    // The same when the ontology changes while the file is open.
    const reloaded = await reloadSession(await open(files, level, nested), withoutB, options);
    expect(touches(reloaded, LONE, A)).toBe(false);
  });
});
