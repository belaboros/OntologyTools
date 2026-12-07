// Spec 0019 FR-1, FR-2, FR-4, FR-6 and NFR speed: the frame commands at one level.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canUndo, convertToFrame, convertToShape, currentLayout, openSession, select, setMember, showLevel, undo, unsavedLevels, visibleAt } from "../../../src/session/index.ts";
import { nodeSize } from "../../../src/autolayout/index.ts";
import { budget } from "../../support/perf-budget.ts";
import { A, B, C, LONE, openAt, options, X, parents } from "./frame-helpers.ts";
import { NS } from "./helpers.ts";

const edgesBetween = (s: Awaited<ReturnType<typeof openAt>>, a: string, b: string) =>
  visibleAt(s).edges.filter((e) => (e.source === a && e.target === b) || (e.source === b && e.target === a));

describe("convert to a frame (FR-1)", () => {
  it("AC-1 convert to a frame", async () => {
    const before = await openAt(1);
    const s = convertToFrame(before, A, options);
    expect(visibleAt(s).frames.frames).toEqual([{ key: A, members: [], depth: 0 }]);
    const [was, is] = [currentLayout(before).nodes[A]!, currentLayout(s).nodes[A]!];
    expect([is.x, is.y]).toEqual([was.x, was.y]);
    expect(is).toMatchObject({ h: options.guide.shapes.frame.emptySize.height });
    expect(edgesBetween(s, A, B)).toHaveLength(1);
    for (const e of visibleAt(s).edges) expect(currentLayout(s).edges[e.key], e.key).toBeDefined();
    const undone = undo(s, options);
    expect(currentLayout(undone)).toBe(currentLayout(before));
    expect(canUndo(undone)).toBe(false);
  });

  it("does nothing for a shape without links, a frame, or a hidden shape", async () => {
    const s = await openAt(1);
    expect(convertToFrame(s, LONE, options)).toBe(s);
    expect(convertToFrame(s, "http://x#Y", options)).toBe(s);
    const framed = convertToFrame(s, A, options);
    expect(convertToFrame(framed, A, options)).toBe(framed);
  });
});

describe("convert to a shape (FR-2)", () => {
  it("AC-2 convert to a shape", async () => {
    const framed = setMember(convertToFrame(await openAt(1), A, options), { frame: A, member: B, inside: true }, options);
    expect(edgesBetween(framed, A, B)).toEqual([]);
    const s = convertToShape(framed, A, options);
    const frame = currentLayout(framed).nodes[A]!;
    const node = visibleAt(s).nodes.find((n) => n.key === A)!;
    expect(currentLayout(s).nodes[A]).toEqual({ x: frame.x, y: frame.y, ...nodeSize(node, options.guide, options.measure) });
    expect(currentLayout(s).nodes[B]).toEqual(currentLayout(framed).nodes[B]);
    expect(edgesBetween(s, A, B)).toHaveLength(1);
    expect(convertToShape(s, A, options)).toBe(s);
  });

  it("AC-2 convert to a shape inside another frame: still a member there", async () => {
    let s = convertToFrame(await openAt(1), A, options);
    s = setMember(s, { frame: A, member: B, inside: true }, options);
    s = setMember(convertToFrame(s, B, options), { frame: B, member: C, inside: true }, options);
    s = convertToShape(s, B, options);
    expect(parents(s, 1)).toEqual({ [B]: A });
  });
});

describe("members (FR-3, FR-4, FR-6)", () => {
  it("AC-4 nested frames", async () => {
    let s = setMember(convertToFrame(await openAt(1), B, options), { frame: B, member: C, inside: true }, options);
    s = setMember(convertToFrame(s, A, options), { frame: A, member: B, inside: true }, options);
    expect(parents(s, 1)).toEqual({ [B]: A, [C]: B });
    expect(setMember(s, { frame: B, member: A, inside: true }, options)).toBe(s); // a cycle
    expect(setMember(s, { frame: A, member: C, inside: true }, options)).toBe(s); // a second parent
    // Also when the new owner comes first by IRI, which settling alone would let win.
    const reverse = setMember(convertToFrame(convertToFrame(await openAt(1), A, options), B, options), { frame: B, member: A, inside: true }, options);
    expect(parents(reverse, 1)).toEqual({ [A]: B });
    expect(setMember(reverse, { frame: A, member: B, inside: true }, options)).toBe(reverse);
    expect(setMember(s, { frame: A, member: LONE, inside: true }, options)).toBe(s); // no link
    expect(setMember(s, { frame: A, member: X, inside: false }, options)).toBe(s); // not a member
  });

  it("each tick and untick is one undo step and marks the levels unsaved", async () => {
    const start = convertToFrame(await openAt(1, [1]), A, options);
    const ticked = setMember(start, { frame: A, member: B, inside: true }, options);
    const unticked = setMember(ticked, { frame: A, member: B, inside: false }, options);
    expect(parents(unticked, 1)).toEqual({});
    expect(currentLayout(undo(unticked, options))).toBe(currentLayout(ticked));
    expect(currentLayout(undo(undo(unticked, options), options))).toBe(currentLayout(start));
    expect(unsavedLevels(ticked)).toEqual([1]);
    expect(unsavedLevels(undo(undo(ticked, options), options))).toEqual([]);
  });

  it("an arrow that ticking hides is no longer selected", async () => {
    const s = convertToFrame(await openAt(1), A, options);
    const [edge] = edgesBetween(s, A, B);
    const ticked = setMember(select(s, { kind: "edge", key: edge!.key }), { frame: A, member: B, inside: true }, options);
    expect(ticked.selection).toBeUndefined();
    const kept = setMember(select(s, { kind: "nodes", keys: [A] }), { frame: A, member: B, inside: true }, options);
    expect(kept.selection).toEqual({ kind: "nodes", keys: [A] });
  });
});

describe("speed (NFR)", () => {
  it("tick at level 4 of acme-v5 within budget(200)", async () => {
    const text = readFileSync(new URL("../../fixtures/acme-v5.owl.ttl", import.meta.url), "utf8");
    const s = convertToFrame(await showLevel(await openSession({ path: "v5", text }, options), 4, options), `${NS}Environment`, options);
    const started = performance.now();
    const ticked = setMember(s, { frame: `${NS}Environment`, member: `${NS}LAB`, inside: true }, options);
    expect(performance.now() - started).toBeLessThan(budget(200));
    expect(parents(ticked, 4)).toEqual({ [`${NS}LAB`]: `${NS}Environment` });
  });
});
