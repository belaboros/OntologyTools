// Spec 0021 FR-8, FR-9, FR-12, FR-16: the ontology changes while a file with a grid is open.
import { describe, expect, it } from "vitest";
import { arrangeBars, frameContext } from "../../../src/layout/index.ts";
import { boxKinds } from "../../../src/model/index.ts";
import { convertToFrame, currentLayout, moveBar, reloadSession, setMember, visibleAt, type SessionState } from "../../../src/session/index.ts";
import { C, c1, c2, G, gridTtl, individual, R, r1, r2, VIA, W } from "../../support/grids.ts";
import { RULES } from "../../support/guide.ts";
import { options, visit } from "./frame-helpers.ts";
import { bars, box, makeGrid, openGrid } from "./grid-helpers.ts";
import { isValidRoute } from "../../support/edits.ts";

const R4 = `${individual("r4", "R")}:W :consistsOf :r4 .\n`;
const message = (s: SessionState) => s.banners.filter((b) => b.kind === "merge" && b.level === s.level).map((b) => b.message);

async function reload(s: SessionState, text: string): Promise<SessionState> {
  const next = await reloadSession(s, text, options);
  const layout = currentLayout(next);
  const visible = visibleAt(next);
  if (layout.grids?.[W]) expect(arrangeBars(layout, frameContext(visible, options.measure, RULES), W)).toBe(layout);
  for (const e of visible.edges) expect(isValidRoute(layout.edges[e.key]!.points, layout.nodes[e.source]!, layout.nodes[e.target]!), e.key).toBe(true);
  return next;
}

describe("parts", () => {
  it("AC-8 part added", async () => {
    const start = makeGrid(await openGrid(1));
    const s = await reload(start, gridTtl(R4));
    expect(bars(s)).toEqual([["c1", "c2"], ["r1", "r2", "r3", "r4"]]);
    expect(message(s)).toEqual(["Level 1 (core): 1 new, 0 removed"]);
    expect(box(s, C)).toEqual(box(start, C));
  });

  it("AC-8 part removed", async () => {
    const s = await reload(makeGrid(await openGrid(1, R4)), gridTtl(R4).replace(":r1 , :r2 , :r3", ":r1 , :r3").replace(/:r2 a .*\n/, ""));
    expect(bars(s)![1]).toEqual(["r1", "r3", "r4"]);
    expect(message(s)).toEqual(["Level 1 (core): 0 new, 1 removed"]);
  });

  it("AC-8 place in the closed list, last after a reorder", async () => {
    const list = (members: string) => `:R owl:oneOf ( ${members} ) .\n`;
    const start = makeGrid(await openGrid(1, list(":r1 :r2 :r3")));
    const after = gridTtl(list(":r1 :r4 :r2 :r3") + R4);
    expect(bars(await reload(start, after))![1]).toEqual(["r1", "r4", "r2", "r3"]);
    const reordered = moveBar(start, { owner: W, bar: r1, by: 1 }, options);
    expect(bars(await reload(reordered, after))![1]).toEqual(["r2", "r1", "r3", "r4"]);
  });

  it("a part that loses its last link leaves the grid; one of several links is enough", async () => {
    const more = `${VIA}:r2 :via :W .\n`;
    const start = makeGrid(await openGrid(1, more));
    const oneLeft = await reload(start, gridTtl(more).replace(":r1 , :r2 , :r3", ":r1 , :r3"));
    expect(bars(oneLeft)![1]).toEqual(["r1", "r2", "r3"]);
    const none = await reload(oneLeft, gridTtl(VIA).replace(":r1 , :r2 , :r3", ":r1 , :r3"));
    expect(bars(none)![1]).toEqual(["r1", "r3"]);
    expect(boxKinds(currentLayout(none)).get(r2)).toBe("shape");
    const [w, b] = [box(none, W), box(none, r2)];
    expect(b.x >= w.x + w.w || b.x + b.w <= w.x || b.y >= w.y + w.h || b.y + b.h <= w.y).toBe(true);
    expect(visibleAt(none).edges.map((e) => [e.source, e.target])).toEqual([[r2, R]]);
  });

  it("a part that loses its type leaves the grid", async () => {
    const s = await reload(makeGrid(await openGrid(1)), gridTtl().replace(":r2 a owl:NamedIndividual , :R", ":r2 a owl:NamedIndividual"));
    expect(bars(s)![1]).toEqual(["r1", "r3"]);
    expect(visibleAt(s).edges.map((e) => [e.source, e.target])).toEqual([[W, r2]]);
  });
});

describe("the grid", () => {
  it("AC-16 class removed", async () => {
    const s = await reload(makeGrid(await openGrid(1)), gridTtl().replace(/:R a owl:Class.*\n/, "").replaceAll(" , :R ;", " ;"));
    expect(bars(s)).toBeUndefined();
    expect([W, c1, c2, r1].map((k) => boxKinds(currentLayout(s)).get(k))).toEqual(["shape", "shape", "shape", "shape"]);
    expect(message(s)[0]).toMatch(/[1-9]\d* removed$/);
    expect(s.frames).toEqual({});
  });

  it("AC-16 all rows removed", async () => {
    const text = gridTtl().replace(" , :r1 , :r2 , :r3", "").replace(/:r\d a .*\n/g, "");
    const s = await reload(makeGrid(await openGrid(1)), text);
    expect(bars(s)).toEqual([["c1", "c2"], []]);
    expect(message(s)).toEqual(["Level 1 (core): 0 new, 3 removed"]);
  });

  it("a new part that a more detailed level has in a frame: it becomes a bar, with a message", async () => {
    const P = `${G}P`;
    const more = `${VIA}${individual("P")}${individual("c9", "C")}:P :hosts :c9 .\n`;
    let s = setMember(convertToFrame(await openGrid(3, more), P, options), { frame: P, member: `${G}c9`, inside: true }, options);
    s = makeGrid(await visit(s, 2));
    expect(bars(s)![0]).toEqual(["c1", "c2"]);
    const next = await reload(s, gridTtl(`${more}:W :consistsOf :c9 .\n`));
    expect(bars(next, 3)![0]).toEqual(["c1", "c2", "c9"]);
    expect(next.banners).toContainEqual({ kind: "frame-conflict", level: 3, message: "Level 3 (detailed): c9 left the frame P, because level 2 (basic) makes it a column of the grid W" });
  });
});

describe("spec 0022: headings", () => {
  it("AC-8 r4 added: the headings span all bars", async () => {
    const s = await reload(makeGrid(await openGrid(1)), gridTtl(R4));
    const [first, last, heading] = [box(s, r1), box(s, `${G}r4`), box(s, R)];
    expect([heading.y, heading.y + heading.h]).toEqual([first.y, last.y + last.h]);
    expect([box(s, C).x, box(s, C).x + box(s, C).w]).toEqual([box(s, c1).x, box(s, c2).x + box(s, c2).w]);
    expect(message(s)).toEqual(["Level 1 (core): 1 new, 0 removed"]);
  });

  it("a class disappears: the other one becomes a plain shape at a free spot", async () => {
    const s = await reload(makeGrid(await openGrid(1)), gridTtl().replace(/:R a owl:Class.*\n/, "").replaceAll(" , :R ;", " ;"));
    expect(boxKinds(currentLayout(s)).get(C)).toBe("shape");
    const b = box(s, C);
    for (const [key, o] of Object.entries(currentLayout(s).nodes)) if (key !== C) expect(b.x >= o.x + o.w || b.x + b.w <= o.x || b.y >= o.y + o.h || b.y + b.h <= o.y, key).toBe(true);
  });
});
