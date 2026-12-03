// Status and level semantics (FR-12, FR-14): EXCLUDED elements are dropped with every triple that mentions
// them, and with every blank node whose description mentions one (so a restriction or list is never left
// half there). DRAFT and FROM_SOURCE_ONTOLOGY elements are unconfirmed. Unlevelled elements are level 1.
import type { AnnotationIris } from "./elements.ts";
import { isBlank, isLiteral, literalParts, localName, type Triple } from "./vocab.ts";

const UNCONFIRMED = new Set(["DRAFT", "FROM_SOURCE_ONTOLOGY"]);

function statusName(term: string): string {
  return isLiteral(term) ? literalParts(term).text : localName(term);
}

export interface StatusSets {
  excluded: Set<string>;
  unconfirmed: Set<string>;
}

export function statusSets(triples: readonly Triple[], annotations: AnnotationIris): StatusSets {
  const sets: StatusSets = { excluded: new Set(), unconfirmed: new Set() };
  if (!annotations.status) return sets;
  for (const [s, p, o] of triples) {
    if (p !== annotations.status || isBlank(s)) continue;
    const name = statusName(o);
    if (name === "EXCLUDED") sets.excluded.add(s);
    else if (UNCONFIRMED.has(name)) sets.unconfirmed.add(s);
  }
  return sets;
}

/** Blank nodes that describe something EXCLUDED, directly or through other such blank nodes. */
function taintedBlanks(triples: readonly Triple[], excluded: ReadonlySet<string>): Set<string> {
  const tainted = new Set<string>();
  const bad = (term: string): boolean => excluded.has(term) || tainted.has(term);
  let changed = excluded.size > 0;
  while (changed) {
    changed = false;
    for (const [s, p, o] of triples) {
      if (isBlank(s) && !tainted.has(s) && (bad(p) || bad(o))) {
        tainted.add(s);
        changed = true;
      }
    }
  }
  return tainted;
}

export function dropExcluded(triples: readonly Triple[], excluded: ReadonlySet<string>): Triple[] {
  if (excluded.size === 0) return triples.slice();
  const tainted = taintedBlanks(triples, excluded);
  const bad = (term: string): boolean => excluded.has(term) || tainted.has(term);
  return triples.filter(([s, p, o]) => !bad(s) && !bad(p) && !bad(o));
}
