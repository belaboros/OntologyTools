#!/usr/bin/env node
// js-ts metrics collector (ADR-0019). Usage: node tools/quality/js-ts/metrics.mjs <components.json>
// Prints the snapshot JSON of docs/architecture/metrics/README.md for that level: the root file gives
// the system level (apps and libraries), apps/<app>/docs/architecture/components.json the app level.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { cruise } from "dependency-cruiser";
import { ESLint } from "eslint";
import ts from "typescript";
import { coupling, cycles, overallResult, round, sdpViolations } from "../arch-metrics/graph.mjs";

const require = createRequire(import.meta.url);
const { globToRegex, buildRules } = require("./boundary-rules.cjs");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

function readUnits(componentsFile) {
  const json = JSON.parse(fs.readFileSync(componentsFile, "utf8"));
  const isSystem = path.resolve(componentsFile) === path.join(ROOT, "docs/architecture/components.json");
  const units = (json.components || []).filter((c) => !isSystem || c.kind === "app" || c.kind === "lib");
  return { isSystem, units: units.map((u) => ({ ...u, regex: u.paths.map((p) => new RegExp(globToRegex(p))) })) };
}

function unitOf(units, file) {
  return units.find((u) => u.regex.some((r) => r.test(file)))?.name;
}

function baseDirs(units) {
  const dirs = units.flatMap((u) => u.paths.map((p) => p.split("*")[0].replace(/\/$/, "")));
  return [...new Set(dirs)].filter((d) => fs.existsSync(path.join(ROOT, d)));
}

async function moduleGraph(units) {
  const dirs = baseDirs(units);
  if (!dirs.length) return { modules: [], violations: [] };
  const options = require(path.join(ROOT, ".dependency-cruiser.cjs")).options;
  const result = await cruise(dirs, { ...options, ruleSet: { forbidden: buildRules(ROOT) }, validate: true });
  const modules = result.output.modules.filter((m) => CODE.test(m.source) && unitOf(units, m.source));
  return { modules, violations: result.output.summary.violations };
}

function addEdge(edges, from, to) {
  const key = `${from}\u0000${to}`;
  edges.set(key, (edges.get(key) || 0) + 1);
}

function dependencyData(units, modules) {
  const edges = new Map();
  const internal = new Map(units.map((u) => [u.name, 0]));
  const external = new Map(units.map((u) => [u.name, new Set()]));
  for (const mod of modules) {
    const from = unitOf(units, mod.source);
    for (const dep of mod.dependencies) {
      const to = dep.coreModule ? undefined : unitOf(units, dep.resolved);
      if (to === from) internal.set(from, internal.get(from) + 1);
      else if (to) addEdge(edges, from, to);
      else if (dep.dependencyTypes.some((t) => t.startsWith("npm"))) external.get(from).add(packageName(dep.module));
    }
  }
  const dependencies = [...edges].map(([key, count]) => {
    const [from, to] = key.split("\u0000");
    return { from, to, count };
  });
  return { dependencies, internal, external };
}

function packageName(specifier) {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0];
}

function abstractness(files) {
  let abstract = 0;
  let all = 0;
  const visit = (node) => {
    if (ts.isInterfaceDeclaration(node)) [abstract, all] = [abstract + 1, all + 1];
    else if (ts.isClassDeclaration(node)) {
      const isAbstract = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AbstractKeyword);
      [abstract, all] = [abstract + (isAbstract ? 1 : 0), all + 1];
    } else if (ts.isTypeAliasDeclaration(node)) all += 1;
    ts.forEachChild(node, visit);
  };
  for (const file of files) {
    visit(ts.createSourceFile(file, fs.readFileSync(path.join(ROOT, file), "utf8"), ts.ScriptTarget.Latest, true));
  }
  return all === 0 ? null : round(abstract / all);
}

async function functionComplexity(files) {
  if (!files.length) return [];
  const eslint = new ESLint({ cwd: ROOT, overrideConfig: { rules: { complexity: ["warn", 0] } } });
  const results = await eslint.lintFiles(files);
  return results.flatMap((r) =>
    r.messages
      .filter((m) => m.ruleId === "complexity")
      .map((m) => ({
        file: path.relative(ROOT, r.filePath),
        function: (m.message.match(/^(.*?) has a complexity/)?.[1] || "function") + `:${m.line}`,
        cc: Number(m.message.match(/complexity of (\d+)/)?.[1] || 0),
      })),
  );
}

function violationList(isSystem, units, cruiseViolations, dependencies) {
  const kindOf = (v) => (v.rule.name === "no-circular" ? "cycle" : "boundary");
  const list = cruiseViolations
    .filter((v) => unitOf(units, v.from))
    .map((v) => ({ kind: kindOf(v), detail: `${v.rule.name}: ${v.from} -> ${v.to}` }));
  if (isSystem) {
    const kind = new Map(units.map((u) => [u.name, u.kind]));
    for (const d of dependencies) {
      if (kind.get(d.from) === "app" && kind.get(d.to) === "app") list.push({ kind: "boundary", detail: `app ${d.from} -> app ${d.to}` });
    }
  }
  for (const d of dependencies) {
    const from = units.find((u) => u.name === d.from);
    if (!(from.mayDependOn || []).includes(d.to)) list.push({ kind: "boundary", detail: `${d.from} -> ${d.to} not in mayDependOn` });
  }
  return dedupe(list);
}

function dedupe(list) {
  const seen = new Set();
  return list.filter((v) => !seen.has(v.detail) && seen.add(v.detail));
}

function componentRows(units, modules, data, metrics) {
  return units.map((u) => {
    const files = modules.filter((m) => unitOf(units, m.source) === u.name).map((m) => m.source);
    const { ca, ce, instability } = metrics.get(u.name);
    const a = abstractness(files.filter((f) => /\.(ts|tsx|mts|cts)$/.test(f)));
    return {
      name: u.name,
      ca,
      ce,
      instability,
      relationalCohesion: files.length ? round((data.internal.get(u.name) + 1) / files.length) : null,
      abstractness: a,
      distance: a == null ? null : round(Math.abs(a + instability - 1)),
      externalDeps: [...data.external.get(u.name)].sort(),
      modules: files.length,
    };
  });
}

function gitSha() {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

async function main(componentsFile) {
  const { isSystem, units } = readUnits(componentsFile);
  const { modules, violations } = await moduleGraph(units);
  const data = dependencyData(units, modules);
  const names = units.map((u) => u.name);
  const metrics = coupling(names, data.dependencies);
  const fns = await functionComplexity(modules.map((m) => m.source));
  const cycleList = cycles(names, data.dependencies);
  const snapshot = {
    date: new Date().toISOString().slice(0, 10),
    commit: gitSha(),
    languages: ["js-ts"],
    functions: {
      count: fns.length,
      ccAvg: fns.length ? round(fns.reduce((s, f) => s + f.cc, 0) / fns.length) : 0,
      ccMax: Math.max(0, ...fns.map((f) => f.cc)),
      overWarn: fns.filter((f) => f.cc > 10).sort((a, b) => b.cc - a.cc),
    },
    components: componentRows(units, modules, data, metrics),
    dependencies: data.dependencies,
    cycles: cycleList,
    violations: [
      ...violationList(isSystem, units, violations, data.dependencies),
      ...cycleList.map((c) => ({ kind: "cycle", detail: c.join(" -> ") })),
      ...sdpViolations(data.dependencies, metrics),
      ...fns.filter((f) => f.cc > 15).map((f) => ({ kind: "cc", detail: `${f.file} ${f.function}: CC ${f.cc}` })),
    ],
  };
  snapshot.result = overallResult(snapshot);
  return snapshot;
}

const file = process.argv[2];
if (!file) {
  console.error("Usage: node tools/quality/js-ts/metrics.mjs <components.json>");
  process.exit(64);
}
process.stdout.write(JSON.stringify(await main(file), null, 2) + "\n");
