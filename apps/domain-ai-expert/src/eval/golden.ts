// The golden set (plan 0008, Data and interfaces): eval/golden.yaml, validated with zod.
import { parse } from "yaml";
import { z } from "zod";

const Verdict = z.enum(["True", "False", "Unknown"]);

/** A hand-written hypothesis per part, in notation: lets a test confirm the expected verdicts with the reasoner. */
const ReferencePart = z.strictObject({ given: z.array(z.string()).default([]), claim: z.array(z.string()).min(1) });

export const GoldenItem = z
  .strictObject({
    id: z.string().regex(/^[A-Z]\d+[a-z0-9-]*$/),
    kind: z.enum(["question", "statement", "consultation", "out-of-scope", "teacher"]),
    input: z.string().min(1),
    /** Teacher level 1-3; 4 means level 3 with "show technical". */
    level: z.number().int().min(1).max(4).default(3),
    expect: z.strictObject({ overall: z.enum(["True", "False", "Unknown", "Partly"]), parts: z.array(Verdict).min(1) }).optional(),
    reference: z.array(ReferencePart).optional(),
    requiredIris: z.array(z.string()).default([]),
    /** IRIs that must not appear in any citation (e.g. elements above the teacher level). */
    forbiddenCitations: z.array(z.string()).default([]),
  })
  .refine((item) => (item.kind === "statement") === (item.expect !== undefined), { message: "statement items, and only they, have expect" })
  .refine((item) => !item.reference || item.reference.length === item.expect?.parts.length, { message: "reference needs one hypothesis per expected part" });

export type GoldenItem = z.infer<typeof GoldenItem>;

export const GoldenSet = z.array(GoldenItem).min(1).refine((items) => new Set(items.map((i) => i.id)).size === items.length, { message: "ids must be unique" });

export function parseGolden(text: string): GoldenItem[] {
  return GoldenSet.parse(parse(text));
}

/** The chat settings an item's level stands for. */
export function chatSettings(item: GoldenItem): { level: number; showTechnical: boolean } {
  return item.level === 4 ? { level: 3, showTechnical: true } : { level: item.level, showTechnical: false };
}
