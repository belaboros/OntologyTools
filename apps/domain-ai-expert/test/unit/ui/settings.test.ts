import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, SETTINGS_KEY, type Settings } from "../../../src/ui/settings.ts";

function memory(): Storage {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k), clear: () => data.clear(), key: () => null, length: 0 };
}

const chosen: Settings = { detailLevel: 2, teacherLevel: 1, showTechnical: true, legendOpen: false, options: { width: 300, folded: true }, element: { width: 600, folded: false } };

describe("settings store (spec 0009, FR-14, AC-19)", () => {
  it("has the plan's defaults", () => {
    expect(DEFAULT_SETTINGS).toEqual({ detailLevel: 1, teacherLevel: 3, showTechnical: false, legendOpen: true, options: { width: 280, folded: false }, element: { width: 420, folded: false } });
    expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips every field", () => {
    const store = memory();
    saveSettings(store, chosen);
    expect(JSON.parse(store.getItem(SETTINGS_KEY)!)).toEqual(chosen);
    expect(loadSettings(store)).toEqual(chosen);
  });

  it("falls back per field on invalid values", () => {
    const store = memory();
    store.setItem(SETTINGS_KEY, JSON.stringify({ detailLevel: 7, teacherLevel: 2, showTechnical: "yes", legendOpen: false, options: { width: -5, folded: true }, element: "wide" }));
    expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, teacherLevel: 2, legendOpen: false, options: { width: 280, folded: true } });
    store.setItem(SETTINGS_KEY, "{not json");
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
    store.setItem(SETTINGS_KEY, "[1,2]");
    expect(loadSettings(store)).toEqual(DEFAULT_SETTINGS);
  });

  it("works without storage or when it throws", () => {
    expect(loadSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(undefined, chosen)).not.toThrow();
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); } };
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(broken, chosen)).not.toThrow();
  });
});
