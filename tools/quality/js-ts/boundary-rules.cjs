// Builds dependency-cruiser `forbidden` rules from the components.json files (ADR-0019).
// Shared by .dependency-cruiser.cjs and the metrics collector, so both read the same boundaries.
const fs = require("node:fs");
const path = require("node:path");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function escapeRegex(text) {
  return text.replace(/[.+^${}()|[\]\\]/g, "\\$&");
}

/** "apps/x/src/model/**" -> "^apps/x/src/model/"; "*" matches inside one folder. */
function globToRegex(glob) {
  const body = escapeRegex(glob).replace(/\*\*\/?/g, "\u{1F7B8}").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]");
  const regex = "^" + body.replace(/\u{1F7B8}/gu, ".*");
  return glob.endsWith("**") ? regex : regex + "$";
}

function pathsRegex(paths) {
  return paths.map(globToRegex).join("|");
}

function loadLevels(root) {
  const system = readJson(path.join(root, "docs/architecture/components.json"));
  const apps = (system.components || []).filter((c) => c.kind === "app");
  const appLevels = apps
    .map((app) => ({ app: app.name, file: path.join(root, "apps", app.name, "docs/architecture/components.json") }))
    .filter((level) => fs.existsSync(level.file))
    .map((level) => ({ app: level.app, components: readJson(level.file).components || [] }));
  return { system: system.components || [], appLevels };
}

/** Rules between units of one level: only mayDependOn, only through public entry points. */
function unitRules(units, prefix, onlyTargets) {
  const rules = [];
  for (const from of units) {
    for (const to of units) {
      if (from.name === to.name || (onlyTargets && !onlyTargets(to))) continue;
      const allowed = (from.mayDependOn || []).includes(to.name);
      if (!allowed) {
        rules.push({
          name: `${prefix}:${from.name}->${to.name}`,
          comment: `${from.name} may not depend on ${to.name}: not in its mayDependOn (components.json)`,
          severity: "error",
          from: { path: pathsRegex(from.paths) },
          to: { path: pathsRegex(to.paths) },
        });
      } else if (to.public && to.public.length) {
        rules.push({
          name: `${prefix}:${from.name}->${to.name}:public-only`,
          comment: `${from.name} may use ${to.name} only through its public entry points`,
          severity: "error",
          from: { path: pathsRegex(from.paths) },
          to: { path: pathsRegex(to.paths), pathNot: pathsRegex(to.public) },
        });
      }
    }
  }
  return rules;
}

function systemRules(units) {
  return [
    {
      name: "no-app-to-other-app",
      comment: "An app never imports from another app (ADR-0010); share code through libs/",
      severity: "error",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "no-lib-to-app",
      comment: "A library never imports from an app (ADR-0015)",
      severity: "error",
      from: { path: "^libs/" },
      to: { path: "^apps/" },
    },
    ...unitRules(units, "system", (to) => to.kind === "lib"),
  ];
}

function buildRules(root) {
  const { system, appLevels } = loadLevels(root);
  return [
    {
      name: "no-circular",
      comment: "No dependency cycles, at any level (metrics/README.md)",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "not-to-unresolvable",
      comment:
        "Every relative import must resolve; an unresolved one would hide the boundary it crosses. " +
        "Package imports cannot cross a boundary, and the type check catches broken ones.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, path: "^\\.{1,2}/" },
    },
    ...systemRules(system),
    ...appLevels.flatMap((level) => unitRules(level.components, `app:${level.app}`)),
  ];
}

module.exports = { buildRules, globToRegex, pathsRegex, loadLevels };
