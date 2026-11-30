// Language-independent component-graph metrics (docs/architecture/metrics/README.md):
// Ca, Ce, I, Stable-Dependencies violations, cycles and the overall result. Used by every
// language collector and by render.mjs when it merges collectors.

/** Ce, Ca and I per unit from a list of {from, to, count} edges between units. */
export function coupling(unitNames, dependencies) {
  const out = new Map(unitNames.map((n) => [n, new Set()]));
  const inc = new Map(unitNames.map((n) => [n, new Set()]));
  for (const { from, to } of dependencies) {
    out.get(from)?.add(to);
    inc.get(to)?.add(from);
  }
  const result = new Map();
  for (const name of unitNames) {
    const ce = out.get(name).size;
    const ca = inc.get(name).size;
    result.set(name, { ca, ce, instability: ca + ce === 0 ? 0 : round(ce / (ca + ce)) });
  }
  return result;
}

/** Strongly connected components with more than one unit, each closed as [a, b, a]. */
export function cycles(unitNames, dependencies) {
  const next = new Map(unitNames.map((n) => [n, []]));
  for (const { from, to } of dependencies) if (from !== to) next.get(from)?.push(to);
  const state = { index: 0, stack: [], onStack: new Set(), idx: new Map(), low: new Map(), found: [] };
  for (const name of unitNames) if (!state.idx.has(name)) strongConnect(name, next, state);
  return state.found.map((scc) => [...scc, scc[0]]);
}

function strongConnect(v, next, s) {
  s.idx.set(v, s.index);
  s.low.set(v, s.index++);
  s.stack.push(v);
  s.onStack.add(v);
  for (const w of next.get(v)) {
    if (!s.idx.has(w)) {
      strongConnect(w, next, s);
      s.low.set(v, Math.min(s.low.get(v), s.low.get(w)));
    } else if (s.onStack.has(w)) {
      s.low.set(v, Math.min(s.low.get(v), s.idx.get(w)));
    }
  }
  if (s.low.get(v) !== s.idx.get(v)) return;
  const scc = [];
  let w;
  do {
    w = s.stack.pop();
    s.onStack.delete(w);
    scc.push(w);
  } while (w !== v);
  if (scc.length > 1) s.found.push(scc.reverse());
}

/** Dependencies A -> B where I(B) > I(A). */
export function sdpViolations(dependencies, metrics) {
  return dependencies
    .filter(({ from, to }) => metrics.get(to)?.instability > metrics.get(from)?.instability)
    .map(({ from, to }) => ({
      kind: "sdp",
      detail: `${from} (I=${metrics.get(from).instability}) -> ${to} (I=${metrics.get(to).instability})`,
    }));
}

/** fail: boundary, cycle, CC > 15 or Ce > 7; warn: SDP, CC 11-15, Ce 5-7, D > 0.5 or H outside 1.5-4.0. */
export function overallResult(snapshot) {
  const kinds = new Set(snapshot.violations.map((v) => v.kind));
  const ceMax = Math.max(0, ...snapshot.components.map((c) => c.ce));
  if (kinds.has("boundary") || kinds.has("cycle") || kinds.has("cc") || ceMax > 7) return "fail";
  const softComponent = snapshot.components.some(
    (c) => (c.distance ?? 0) > 0.5 || (c.relationalCohesion != null && (c.relationalCohesion < 1.5 || c.relationalCohesion > 4)),
  );
  if (kinds.has("sdp") || snapshot.functions.overWarn.length || ceMax >= 5 || softComponent) return "warn";
  return "pass";
}

export function round(value, digits = 2) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}
