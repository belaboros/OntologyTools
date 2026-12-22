// Spec 0023 AC-14: files of versions 1 to 5 open with every arrow drawn as before that spec. The snapshot was
// made before any other change of spec 0023, and so were the routes in old-layout-routes.json; never update them to
// make a change pass. Spec 0025 changes only the routes of arrows that a file doesn't have (its FR-4 and FR-7).
import { describe, expect, it } from "vitest";
import { currentLayout, openSession, unsavedLevels } from "../../../src/session/index.ts";
import oldRoutes from "../../fixtures/old-layout-routes.json" with { type: "json" };
import type { EdgeRoute } from "../../../src/model/index.ts";
import { c1, C, G, gridTtl, individual, R, VIA, W } from "../../support/grids.ts";
import { measureText, VARIANT_B } from "../../support/guide.ts";

const cls = (name: string) => `:${name} a owl:Class ; rdfs:label "${name}" ; :level 1 .\n`;
const link = (from: string, property: string, to: string) => `:${from} :${property} :${to} .\n`;
const LINKS = [["p1", "via", "p2"], ["p1", "hosts", "p2"], ["p2", "via", "p3"], ["p3", "via", "p3"], ["p3", "via", "p1"], ["p1", "via", "F"], ["F", "hosts", "m"], ["p2", "hosts", "c1"], ["p3", "hosts", "W"]] as const;
const text = gridTtl(VIA + cls("K") + ["p1", "p2", "p3", "F", "m"].map((n) => individual(n)).join("") + LINKS.map(([from, property, to]) => link(from, property, to)).join(""));

const [p1, p2, p3, F, m, K] = ["p1", "p2", "p3", "F", "m", "K"].map((n) => G + n) as [string, string, string, string, string, string];
const box = (x: number, y: number, w = 150, h = 50) => ({ x, y, w, h });
const key = (from: string, property: string, to: string) => `assertion ${G}${from} ${G}${property} ${G}${to}`;

/** p1 at the top left, p2 right of it, p3 below p2; F, K and m below p1; the grid and its parts on the right. */
const shapes = { [p1]: box(0, 0), [p2]: box(400, 0), [p3]: box(400, 300), [K]: box(0, 700) };

const kept: Record<string, EdgeRoute> = {
  // Two parallel arrows, both off-centre, the second with bends.
  [key("p1", "via", "p2")]: { points: [[150, 12], [400, 12]], label: { dx: 7, dy: -13 } },
  [key("p1", "hosts", "p2")]: { points: [[150, 40], [270, 40], [270, 33], [400, 33]] },
  // A self-loop, not where the editor would put it.
  [key("p3", "via", "p3")]: { points: [[550, 340], [600, 340], [600, 270], [500, 270], [500, 300]], label: { dx: 0, dy: -10 } },
  // Bends on the way to the frame or shape F.
  [key("p1", "via", "F")]: { points: [[20, 50], [20, 120], [70, 120], [70, 300]] },
};
const byShape: Record<"straight" | "orthogonal", Record<string, EdgeRoute>> = {
  // Off the centre line, and with one bend.
  straight: { [key("p2", "via", "p3")]: { points: [[420, 50], [530, 300]] }, [key("p3", "via", "p1")]: { points: [[400, 310], [260, 170], [140, 50]] } },
  orthogonal: { [key("p2", "via", "p3")]: { points: [[410, 50], [410, 300]] }, [key("p3", "via", "p1")]: { points: [[400, 310], [140, 310], [140, 50]] } },
};

type Shape = keyof typeof byShape;
const old = oldRoutes as unknown as Record<string, Record<string, EdgeRoute>>;

const plainGrid = { [W]: box(900, 0), [C]: box(900, 900), [R]: box(1200, 900), ...Object.fromEntries(["c1", "c2", "r1", "r2", "r3"].map((n, i) => [G + n, box(900 + 200 * i, 600)])) };
const gridBox = { ...box(900, 0, 600, 400), bars: ["c1", "c2", "r1", "r2", "r3"].map((n) => G + n), columns: { class: C }, rows: { class: R } };

/** Every part that version `version` can hold, as that version wrote it. */
function fileOf(version: number, shape: Shape): string {
  const file = { format: "ontology-diagram-editor/layout", version, edges: { ...kept, ...byShape[shape] } as Record<string, EdgeRoute> };
  const nodes: Record<string, object> = { ...shapes };
  const frames: Record<string, object> = {};
  const grids: Record<string, object> = {};
  Object.assign(nodes, version >= 3 ? { [m]: box(40, 340) } : { [F]: box(0, 300), [m]: box(0, 500) });
  if (version >= 3) frames[F] = { ...box(0, 300, 300, 200), made: true, members: [m] };
  if (version < 4) Object.assign(nodes, plainGrid);
  else if (version === 4) Object.assign(nodes, { [C]: plainGrid[C], [R]: plainGrid[R] });
  if (version === 4) grids[W] = gridBox;
  if (version === 5) grids[W] = { ...gridBox, bars: [...gridBox.bars, C, R].sort(), classShapes: true };
  return JSON.stringify({ ...file, nodes, ...(version >= 2 ? { frames } : {}), ...(version >= 4 ? { grids } : {}) });
}

/** One short line per arrow, for the snapshot. */
const lines = (edges: Record<string, EdgeRoute>) => Object.entries(edges).map(([k, route]) => `${k.replaceAll(G, ":")} ${JSON.stringify(route)}`);

const open = (file: string) => openSession({ path: "old.owl.ttl", text, files: { 1: file } }, { guide: VARIANT_B, measure: measureText });

const CASES = [1, 2, 3, 4, 5].flatMap((version) => (["straight", "orthogonal"] as const).map((shape) => ({ version, shape })));

/** Every route of a file that the editor of spec 0022 saved, those it chose itself included. */
const savedRoutes = (version: number, shape: Shape) => Object.fromEntries(Object.entries(old[`v${version} ${shape}`]!).map(([k, route]) => [k.replaceAll(/(^|\s):/g, `$1${G}`), route]));

describe("layout files of versions 1 to 5 (spec 0023 AC-14)", () => {
  it.each(CASES)("v$version with $shape routes: every route as saved, no level unsaved", async ({ version, shape }) => {
    const saved = savedRoutes(version, shape);
    expect(saved).toMatchObject({ ...kept, ...byShape[shape] });
    const s = await open(JSON.stringify({ ...(JSON.parse(fileOf(version, shape)) as object), edges: saved }));
    const { edges, frames, grids } = currentLayout(s);
    expect(edges).toEqual(saved);
    expect(edges[key("p2", "hosts", "c1")], c1).toBeDefined();
    expect(frames ?? []).toEqual(version >= 3 ? [F] : []);
    expect(Object.keys(grids ?? {})).toEqual(version >= 4 ? [W] : []);
    expect(unsavedLevels(s)).toEqual([]);
  });

  it.each(CASES)("v$version with only some $shape routes: those as saved, a new one for each other arrow", async ({ version, shape }) => {
    const { edges } = currentLayout(await open(fileOf(version, shape)));
    const saved = { ...kept, ...byShape[shape] };
    expect(edges).toMatchObject(saved);
    expect(Object.keys(edges).sort()).toEqual(Object.keys(savedRoutes(version, shape)).sort());
    for (const [k, { points }] of Object.entries(edges)) if (!saved[k]) expect(points.length, k).toBeGreaterThanOrEqual(2);
  });

  it("v2 with a frame, which it only knows as a box: routes as before", async () => {
    const file = JSON.parse(fileOf(2, "straight")) as { nodes: Record<string, object>; frames: object };
    delete file.nodes[F];
    file.frames = { [F]: box(0, 300, 300, 200) };
    expect(lines(currentLayout(await open(JSON.stringify(file))).edges)).toMatchSnapshot();
  });
});
