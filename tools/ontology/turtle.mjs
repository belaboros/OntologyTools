// Helpers for ontology checks (ADR-1020): load a Turtle file into an N3 store, and read an RDF list.
import fs from "node:fs";
import N3 from "n3";

/** The longest RDF list readList follows; Turtle lists are finite, so this only guards cycles. */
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
