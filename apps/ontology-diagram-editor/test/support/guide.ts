// Design guides for tests (plan 0007 T5): the shipped variant-b, its orthogonal twin, guides with a few
// values changed, and a text measurer that depends on the font, so box widths are predictable.
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DesignGuide } from "../../src/guide/index.ts";
import { loadGuide } from "../../src/guide/load.ts";
import { layoutRules, type LayoutRules, type RouteContext, type RouteRules } from "../../src/layout/index.ts";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Loads a guide relative to the app folder; throws on errors so a broken fixture fails loudly. */
export function guideAt(rel: string): DesignGuide {
  const result = loadGuide(path.join(appDir, rel));
  if (!result.ok) throw new Error(result.errors.map((e) => `${e.file}: ${e.key}: ${e.reason}`).join("\n"));
  return result.guide;
}

export const VARIANT_B: DesignGuide = guideAt("design-guides/variant-b.yaml");
export const ORTHOGONAL: DesignGuide = guideAt("test/fixtures/guides/orthogonal.yaml");
export const WIDE: DesignGuide = guideAt("test/fixtures/guides/wide.yaml");

export type DeepPartial<T> = T extends readonly unknown[] ? T : T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

function merge(base: unknown, over: unknown): unknown {
  if (over === undefined) return base;
  if (Array.isArray(over) || typeof over !== "object" || over === null || typeof base !== "object" || base === null) return over;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) out[k] = merge(out[k], v);
  return out;
}

/** `base` (default VARIANT_B) with `overrides` merged in, key by key; arrays are replaced whole. */
export function withGuide(overrides: DeepPartial<DesignGuide>, base: DesignGuide = VARIANT_B): DesignGuide {
  return merge(base, overrides) as DesignGuide;
}

/** Test measurer: width = characters × font size × 0.6. */
export function measureText(text: string, font: { size: number }): number {
  return text.length * font.size * 0.6;
}

/** The layout rules of ORTHOGONAL: today's routing, for layout tests that predate spec 0007. */
export const RULES: LayoutRules = layoutRules(ORTHOGONAL);
/** The layout rules of VARIANT_B (straight lines). */
export const STRAIGHT: LayoutRules = layoutRules(VARIANT_B);

/** What moving a shape needs, for tests without round corners. */
export const routesOf = (rules: RouteRules): RouteContext => ({ rules, outlineOf: () => ({ spec: { kind: "rect", cornerRadius: 0 } }) });
