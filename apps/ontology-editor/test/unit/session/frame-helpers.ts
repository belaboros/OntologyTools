// A small ontology in which every class can be a member of A or B, for the frame commands (spec 0019).
import { layoutText, openSession, showLevel, visibleAt, type Level, type LevelFiles, type SessionState } from "../../../src/session/index.ts";
import { VARIANT_B } from "../../support/guide.ts";
import { measure } from "./helpers.ts";

export const options = { guide: VARIANT_B, measure };
const N = "http://x#";
export const [A, B, C, X, Y, LONE] = ["A", "B", "C", "X", "Y", "Lone"].map((k) => N + k) as [string, string, string, string, string, string];

export const ttl = `@prefix : <${N}> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
:level a owl:AnnotationProperty .
:A a owl:Class ; rdfs:label "A" ; :level 1 .
:B a owl:Class ; rdfs:label "B" ; :level 1 ; rdfs:subClassOf :A .
:C a owl:Class ; rdfs:label "C" ; :level 1 ; rdfs:subClassOf :A , :B .
:X a owl:Class ; rdfs:label "X" ; :level 1 ; rdfs:subClassOf :A , :B .
:Y a owl:Class ; rdfs:label "Y" ; :level 3 ; rdfs:subClassOf :A .
:Lone a owl:Class ; rdfs:label "Lone" ; :level 1 .
`;

/** Opens the ontology with saved files for the given levels, showing `level`. */
export async function openAt(level: Level, saved: Level[] = [1, 2, 3, 4], text = ttl): Promise<SessionState> {
  let s = await openSession({ path: "x.owl.ttl", text }, options);
  const files: LevelFiles = {};
  for (const l of saved) {
    s = await showLevel(s, l, options);
    files[l] = layoutText(s, l);
  }
  return showLevel(await openSession({ path: "x.owl.ttl", text, files }, options), level, options);
}

/** Shows levels in order and returns to the last one. */
export async function visit(s: SessionState, ...levels: Level[]): Promise<SessionState> {
  for (const level of levels) s = await showLevel(s, level, options);
  return s;
}

/** Member key -> owner key at a level. */
export const parents = (s: SessionState, level: Level) => Object.fromEntries(visibleAt(s, level).frames.parent);
export const frames = (s: SessionState, level: Level) => visibleAt(s, level).frames.frames.map((f) => f.key);
