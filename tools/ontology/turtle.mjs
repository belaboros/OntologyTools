// Helpers for ontology checks (ADR-0020): load a Turtle file into an N3 store, hash a file, and compare
// triples across files, including triples with blank nodes, which are matched by structure, not label.
import crypto from "node:crypto";
import fs from "node:fs";
import N3 from "n3";

/** Deepest blank-node nesting followed by `signature`; Turtle `[]` and lists are trees, so this only guards cycles. */
const MAX_DEPTH = 32;

/**
 * Parses a Turtle file into an N3 store.
 * @param {string} file
 * @returns {N3.Store}
 * @throws {Error} whose message names the file and, for a parse error, N3's message with its line.
 */
export function loadTurtle(file) {
  let text;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (err) {
    throw new Error(`${file}: cannot read (${err.code ?? err.message})`, { cause: err });
  }
  try {
    return new N3.Store(new N3.Parser().parse(text));
  } catch (err) {
    throw new Error(`${file}: ${err.message}`, { cause: err });
  }
}

/**
 * @param {string} file
 * @returns {string} the SHA-256 of the file's bytes, in hex.
 */
export function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

/**
 * @param {N3.Quad} q
 * @returns {boolean} whether the subject or the object is a blank node.
 */
export function hasBlankNode(q) {
  return q.subject.termType === "BlankNode" || q.object.termType === "BlankNode";
}

/**
 * A label-independent key for a term: a named node or literal is its N3 id; a blank node is the sorted
 * list of its outgoing (predicate, object signature) pairs, computed recursively.
 * @param {N3.Store} store
 * @param {N3.Term} term
 * @param {number} [depth]
 * @returns {string}
 */
export function signature(store, term, depth = 0) {
  if (term.termType !== "BlankNode") return term.id;
  if (depth >= MAX_DEPTH) return "[…]";
  const pairs = store
    .getQuads(term, null, null, null)
    .map((q) => `${q.predicate.id} ${signature(store, q.object, depth + 1)}`)
    .sort();
  return `[${pairs.join(" ; ")}]`;
}

/**
 * @param {N3.Store} store
 * @param {N3.Quad} q
 * @returns {string} the triple's key, with blank nodes replaced by their signatures.
 */
export function tripleSignature(store, q) {
  return `${signature(store, q.subject)} ${q.predicate.id} ${signature(store, q.object)}`;
}

/**
 * Counts the signatures of the store's triples that have a blank node.
 * @param {N3.Store} store
 * @returns {Map<string, number>}
 */
export function blankTripleSignatures(store) {
  const counts = new Map();
  for (const q of store.getQuads(null, null, null, null)) {
    if (!hasBlankNode(q)) continue;
    const key = tripleSignature(store, q);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * Lists what `part` has more of than `whole`, so an empty result means `part` is contained in `whole`
 * as a multiset.
 * @param {Map<string, number>} part
 * @param {Map<string, number>} whole
 * @returns {string[]} one entry per missing signature, with the shortfall.
 */
export function missingFromMultiset(part, whole) {
  const missing = [];
  for (const [key, n] of part) {
    const have = whole.get(key) ?? 0;
    if (have < n) missing.push(`${key} (${n - have} of ${n} missing)`);
  }
  return missing;
}

/**
 * @param {N3.Store} store
 * @returns {Set<string>} the IRIs that are the subject of at least one triple.
 */
export function namedSubjects(store) {
  const iris = new Set();
  for (const s of store.getSubjects(null, null, null)) if (s.termType === "NamedNode") iris.add(s.value);
  return iris;
}

/**
 * Reads an RDF list (rdf:first / rdf:rest) into an array of its items.
 * @param {N3.Store} store
 * @param {N3.Term} head
 * @returns {N3.Term[] | null} the items, or null when the list is malformed.
 */
export function readList(store, head) {
  const first = "http://www.w3.org/1999/02/22-rdf-syntax-ns#first";
  const rest = "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest";
  const nil = "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil";
  const items = [];
  let node = head;
  while (node.value !== nil) {
    const firsts = store.getObjects(node, first, null);
    const rests = store.getObjects(node, rest, null);
    if (firsts.length !== 1 || rests.length !== 1 || items.length >= MAX_DEPTH) return null;
    items.push(firsts[0]);
    node = rests[0];
  }
  return items;
}
