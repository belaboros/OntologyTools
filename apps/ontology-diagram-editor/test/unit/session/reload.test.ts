import { describe, expect, it } from "vitest";
import { applyEdit, canUndo, convertToFrame, fileDeleted, isUnsaved, openSession, reloadSession, setMember, currentLayout } from "../../../src/session/index.ts";
import { moveEnd, moveNode } from "../../../src/layout/index.ts";
import type { Box } from "../../../src/model/index.ts";
import { A, B, C, frames, openAt, options, parents, ttl, visit } from "./frame-helpers.ts";
import { NS, acme, measure, opened } from "./helpers.ts";
import { ORTHOGONAL, RULES, routesOf, STRAIGHT, VARIANT_B } from "../../support/guide.ts";

describe("reload (FR-19, FR-22)", () => {
  it("shows the changed source and diagram, keeps unsaved moves, clears the history", async () => {
    let s = await opened();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, routesOf(RULES)));
    const moved = currentLayout(s).nodes[`${NS}Dashboard`];
    const changed = acme + "\n:Brand a owl:Class ; :level 1 .\n";
    s = await reloadSession(s, changed, { guide: ORTHOGONAL, measure });
    expect(s.text).toBe(changed);
    expect(s.graph?.nodes.some((n) => n.key === `${NS}Brand`)).toBe(true);
    expect(currentLayout(s).nodes[`${NS}Dashboard`]).toEqual(moved);
    expect(canUndo(s)).toBe(false);
    expect(isUnsaved(s)).toBe(true);
    expect(s.banners).toEqual([{ kind: "merge", level: 1, message: "Level 1 (core): 1 new, 0 removed" }]);
  });

  it("a broken reload keeps the last good diagram with an error banner; a fixed one recovers", async () => {
    const good = await opened();
    const broken = await reloadSession(good, acme + "\n:oops :p\n", { guide: ORTHOGONAL, measure });
    expect(broken.graph).toBe(good.graph);
    expect(currentLayout(broken)).toBe(currentLayout(good));
    expect(broken.banners).toEqual([{ kind: "parse-error", message: expect.stringMatching(/line \d+/) }]);
    const fixed = await reloadSession(broken, acme, { guide: ORTHOGONAL, measure });
    expect(fixed.banners).toEqual([]);
    expect(fixed.graph).not.toBe(good.graph);
  });

  it("a file that does not parse on open shows the error and no diagram", async () => {
    const s = await openSession({ path: "bad.owl.ttl", text: "@prefix : <http://x#> .\n:a :b\n" }, { guide: ORTHOGONAL, measure });
    expect(s.graph).toBeUndefined();
    expect(s.parseError?.line).toBe(3);
    expect(s.text).toBe("@prefix : <http://x#> .\n:a :b\n");
  });

  it("a deleted file keeps the diagram and shows a banner", async () => {
    const s = fileDeleted(await opened());
    expect(s.banners).toEqual([{ kind: "deleted", message: expect.stringMatching(/deleted or moved/) }]);
    expect(s.graph).toBeDefined();
  });
});

describe("placed ends when the ontology changes (spec 0023 FR-14)", () => {
  it.each([["straight", VARIANT_B, STRAIGHT], ["orthogonal", ORTHOGONAL, RULES]] as const)("AC-15 %s: one arrow removed, a class added", async (_, guide, rules) => {
    const load = { guide, measure };
    const [kept, gone] = [B, C].map((k) => `subclass ${k} http://www.w3.org/2000/01/rdf-schema#subClassOf ${A}`) as [string, string];
    let s = await openSession({ path: "x.owl.ttl", text: ttl }, load);
    for (const key of [kept, gone]) {
      s = applyEdit(s, (l) => moveEnd(l, key, "source", { side: "left", at: 0.25 }, routesOf(rules)));
      s = applyEdit(s, (l) => moveEnd(l, key, "target", { side: "right", at: 0.75 }, routesOf(rules)));
    }
    const before = currentLayout(s).edges;
    expect([before[kept]!.placed, before[gone]!.placed]).toEqual(Array(2).fill({ source: { side: "left", at: 0.25 }, target: { side: "right", at: 0.75 } }));
    const changed = ttl.replace(":C a owl:Class ; rdfs:label \"C\" ; :level 1 ; rdfs:subClassOf :A , :B", ":C a owl:Class ; rdfs:label \"C\" ; :level 1 ; rdfs:subClassOf :B") + ":New a owl:Class ; :level 1 .\n";
    s = await reloadSession(s, changed, load);
    expect(currentLayout(s).nodes["http://x#New"]).toBeDefined();
    expect(currentLayout(s).edges[kept]).toEqual(before[kept]);
    expect(currentLayout(s).edges[gone]).toBeUndefined();
  });
});

describe("frames when the ontology changes (spec 0019 FR-12)", () => {
  /** Frame A with member C at level 2; levels 2 and 3 are loaded, level 2 is shown. */
  async function framed() {
    const s = setMember(convertToFrame(await openAt(2), A, options), { frame: A, member: C, inside: true }, options);
    return visit(s, 3, 2);
  }
  const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("AC-12 last link removed", async () => {
    const before = await framed();
    const s = await reloadSession(before, ttl.replace("rdfs:subClassOf :A , :B .\n:X", "rdfs:subClassOf :B .\n:X"), options);
    for (const level of [2, 3] as const) {
      expect(frames(s, level)).toEqual([A]);
      expect(parents(s, level)).toEqual({});
      const { nodes } = s.levels[level]!.layout;
      expect(overlap(nodes[A]!, nodes[C]!)).toBe(false);
      expect(nodes[A]).toEqual(before.levels[level]!.layout.nodes[A]);
    }
    // Level 1 has no frame and reports its removed arrow; level 3 inherits the membership and counts nothing.
    expect(s.banners.filter((b) => b.kind === "merge" && b.level !== 1)).toEqual([{ kind: "merge", level: 2, message: "Level 2 (basic): 0 new, 1 removed" }]);
    expect(isUnsaved(s, 2)).toBe(true);
  });

  it("one of several links removed: it stays a member", async () => {
    const both = ttl + ":p a owl:ObjectProperty ; rdfs:domain :A ; rdfs:range :C ; :level 1 .\n";
    const start = setMember(convertToFrame(await openAt(2, [2], both), A, options), { frame: A, member: C, inside: true }, options);
    expect(parents(await reloadSession(start, ttl, options), 2)).toEqual({ [C]: A });
  });

  it("AC-12 new subclass stays outside", async () => {
    const s = await reloadSession(await framed(), ttl + ':New a owl:Class ; rdfs:label "New" ; :level 1 ; rdfs:subClassOf :A .\n', options);
    expect(parents(s, 2)).toEqual({ [C]: A });
    const { nodes, edges } = currentLayout(s);
    expect(overlap(nodes["http://x#New"]!, nodes[A]!)).toBe(false);
    expect(Object.keys(edges).some((k) => k.startsWith("subclass http://x#New "))).toBe(true);
  });

  it("an owner that is gone releases its members", async () => {
    const s = await reloadSession(await framed(), ttl.replace(/:A a owl:Class.*\n/, "").replaceAll("rdfs:subClassOf :A , :B", "rdfs:subClassOf :B").replaceAll("; rdfs:subClassOf :A ", ""), options);
    expect(s.frames).toEqual({});
    expect(currentLayout(s).frames).toBeUndefined();
  });
});
