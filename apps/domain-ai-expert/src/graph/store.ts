// An indexed, insertion-ordered set of triples. Every match returns triples in the order they were added,
// which keeps the reasoner deterministic.
import { tripleKey, type Triple } from "./vocab.ts";

type Index = Map<string, Triple[]>;

function push(index: Index, key: string, t: Triple): void {
  const list = index.get(key);
  if (list) list.push(t);
  else index.set(key, [t]);
}

function cloneIndex(index: Index): Index {
  const copy: Index = new Map();
  for (const [k, v] of index) copy.set(k, v.slice());
  return copy;
}

export class TripleStore {
  private keys = new Set<string>();
  private list: Triple[] = [];
  private byS: Index = new Map();
  private byP: Index = new Map();
  private byO: Index = new Map();
  private bySP: Index = new Map();
  private byPO: Index = new Map();

  constructor(triples: Iterable<Triple> = []) {
    for (const t of triples) this.add(t);
  }

  get size(): number {
    return this.list.length;
  }

  add(t: Triple): boolean {
    const key = tripleKey(t);
    if (this.keys.has(key)) return false;
    this.keys.add(key);
    this.list.push(t);
    push(this.byS, t[0], t);
    push(this.byP, t[1], t);
    push(this.byO, t[2], t);
    push(this.bySP, `${t[0]}\u0000${t[1]}`, t);
    push(this.byPO, `${t[1]}\u0000${t[2]}`, t);
    return true;
  }

  has(t: Triple): boolean {
    return this.keys.has(tripleKey(t));
  }

  /** Triples matching the given positions; an undefined position matches anything. */
  match(s?: string, p?: string, o?: string): readonly Triple[] {
    const pattern = `${s === undefined ? "-" : "s"}${p === undefined ? "-" : "p"}${o === undefined ? "-" : "o"}`;
    return this.lookup(pattern, s ?? "", p ?? "", o ?? "");
  }

  private lookup(pattern: string, s: string, p: string, o: string): readonly Triple[] {
    const lookups: Record<string, () => readonly Triple[] | undefined> = {
      spo: () => (this.has([s, p, o]) ? [[s, p, o]] : []),
      "sp-": () => this.bySP.get(`${s}\u0000${p}`),
      "-po": () => this.byPO.get(`${p}\u0000${o}`),
      "s-o": () => this.byS.get(s)?.filter((t) => t[2] === o),
      "s--": () => this.byS.get(s),
      "-p-": () => this.byP.get(p),
      "--o": () => this.byO.get(o),
      "---": () => this.list,
    };
    return lookups[pattern]?.() ?? [];
  }

  /** The single object of (s, p), or undefined when there is none. */
  object(s: string, p: string): string | undefined {
    return this.bySP.get(`${s}\u0000${p}`)?.[0]?.[2];
  }

  all(): readonly Triple[] {
    return this.list;
  }

  clone(): TripleStore {
    const copy = new TripleStore();
    copy.keys = new Set(this.keys);
    copy.list = this.list.slice();
    copy.byS = cloneIndex(this.byS);
    copy.byP = cloneIndex(this.byP);
    copy.byO = cloneIndex(this.byO);
    copy.bySP = cloneIndex(this.bySP);
    copy.byPO = cloneIndex(this.byPO);
    return copy;
  }
}

/** Members of an RDF list starting at `head`, in order. Stops at rdf:nil or a broken list. */
export function listMembers(store: TripleStore, head: string, first: string, rest: string, nil: string): string[] {
  const members: string[] = [];
  const seen = new Set<string>();
  let cell: string | undefined = head;
  while (cell !== undefined && cell !== nil && !seen.has(cell)) {
    seen.add(cell);
    const item = store.object(cell, first);
    if (item !== undefined) members.push(item);
    cell = store.object(cell, rest);
  }
  return members;
}
