import { describe, expect, it } from "vitest";
import { applyEdit, canUndo, fileDeleted, isUnsaved, openSession, reloadSession, currentLayout } from "../../../src/session/index.ts";
import { moveNode } from "../../../src/layout/index.ts";
import { NS, acme, measure, opened } from "./helpers.ts";
import { ORTHOGONAL, RULES } from "../../support/guide.ts";

describe("reload (FR-19, FR-22)", () => {
  it("shows the changed source and diagram, keeps unsaved moves, clears the history", async () => {
    let s = await opened();
    s = applyEdit(s, (l) => moveNode(l, `${NS}Dashboard`, 40, 30, RULES));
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
