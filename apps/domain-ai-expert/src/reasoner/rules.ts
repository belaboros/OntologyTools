// The named rules, in the fixed order the engine fires them (plan 0008, reasoner details). AC-3 has
// one test per entry.
import { COVERING_RULE_NAMES } from "./covering.ts";
import { CLASH_RULES } from "./rules-clash.ts";
import { CLASS_RULES } from "./rules-class.ts";
import { PROPERTY_RULES } from "./rules-property.ts";
import { SCHEMA_RULES } from "./rules-schema.ts";
import type { Rule } from "./types.ts";

export const RULES: readonly Rule[] = [...SCHEMA_RULES, ...PROPERTY_RULES, ...CLASS_RULES, ...CLASH_RULES];

/** Every rule name a chain node may carry: RULES plus the covering-axiom rules. */
export const RULE_NAMES: ReadonlySet<string> = new Set([...RULES.map((r) => r.name), ...COVERING_RULE_NAMES]);
