// Shared harness of the shell tests: a fake server behind the ApiClient interface, fixtures and
// small gesture helpers.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, render, waitFor } from "@testing-library/preact";
import { expect } from "vitest";
import type { LayoutLevel, WatchEvent } from "../../../src/api/index.ts";
import type { DesignGuide } from "../../../src/guide/index.ts";
import { levelLayout, readDocument, serializeLayout } from "../../../src/codec/index.ts";
import type { Level } from "../../../src/model/index.ts";
import { App, type ApiClient } from "../../../src/ui/shell/index.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { CANVAS, drag, shapeOf } from "../../support/canvas.ts";

export const NS = "http://analytical.platform.acme.org#";
export const acme = readFileSync(join(import.meta.dirname, "../../fixtures/acme-v2.owl.ttl"), "utf8");
export const measure = (t: string) => t.length * 7;

export class FakeServer implements ApiClient {
  files = new Map<string, string>([["acme-v2.owl.ttl", acme], ["other.owl.ttl", acme.replace(":TDS a owl:Class", ":TDS2 a owl:Class")]]);
  /** Layout files by `<path>.L<level>.json`. */
  layouts = new Map<string, string>();
  saveError: string | undefined;
  /** Levels whose save fails with saveError (all levels when empty). */
  failLevels = new Set<LayoutLevel>();
  listeners = new Map<string, (e: WatchEvent) => void>();
  initialFile: string | undefined = "acme-v2.owl.ttl";
  saves: [string, string, LayoutLevel][] = [];
  /** The design guide the fake server hands out with the session (spec 0007 FR-1). */
  guide: DesignGuide = VARIANT_B;
  session = async () => ({ root: "data", guide: this.guide, ...(this.initialFile ? { initialFile: this.initialFile } : {}) });
  list = async (dir: string) => ({ dir, entries: dir === "" ? [{ name: "sub", kind: "dir" as const }, ...[...this.files.keys()].map((name) => ({ name, kind: "ttl" as const }))] : [] });
  readFile = async (path: string) => {
    const text = this.files.get(path);
    if (text === undefined) throw new Error("404");
    return { path, text, mtimeMs: 1 };
  };
  readLayout = async (path: string, level: LayoutLevel) => this.layouts.get(`${path}.L${level}.json`);
  saveLayout = async (path: string, level: LayoutLevel, text: string) => {
    if (this.saveError && (!this.failLevels.size || this.failLevels.has(level))) throw new Error(this.saveError);
    this.saves.push([path, text, level]);
    this.layouts.set(`${path}.L${level}.json`, text);
  };
  watch = (path: string, onEvent: (e: WatchEvent) => void) => {
    this.listeners.set(path, onEvent);
    return () => this.listeners.delete(path);
  };
}

/** Gives `path` a layout file for `level` equal to its auto-layout, so that level opens without unsaved changes. */
export async function seedLevel(server: FakeServer, level: Level = 1, path = "acme-v2.owl.ttl") {
  const doc = readDocument(server.files.get(path)!);
  if ("parseError" in doc) throw new Error("fixture does not parse");
  server.layouts.set(`${path}.L${level}.json`, serializeLayout((await levelLayout(doc.graph, level, {}, { guide: VARIANT_B, measure })).layout));
}

export async function startApp(server: FakeServer, confirm: (message: string) => boolean) {
  const utils = render(<App client={server} measure={measure} confirm={confirm} />);
  await waitFor(() => expect(utils.container.querySelector(CANVAS)).not.toBeNull(), { timeout: 5000 });
  return utils;
}

export function dragNode(container: Element, key: string) {
  drag(shapeOf(container, key)!, 50, 30);
}

/** The button with exactly this text ("Layout Nodes", not "Layout Nodes 0"), else the first one that contains it. */
export const button = (container: Element, name: string) => {
  const all = [...container.querySelectorAll("button")];
  return (all.find((b) => b.textContent.trim() === name) ?? all.find((b) => b.textContent.includes(name) || b.title === name))!;
};

/** The level selector of the toolbar. */
export const levelSelect = (container: Element) => container.querySelector<HTMLSelectElement>("select.level")!;

export function chooseLevel(container: Element, level: Level) {
  const select = levelSelect(container);
  select.value = String(level);
  fireEvent.change(select);
}
