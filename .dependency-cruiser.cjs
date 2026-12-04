// Boundary and cycle rules for js-ts (ADR-1019), built when this file loads from the
// components.json files at both levels (ADR-0010, ADR-0011, ADR-0015), so they can never drift:
//   system level: no app -> other app, no library -> app, a unit -> only the libraries in its
//                 mayDependOn and only through their `public` entry points;
//   app level:    a component -> only the components in its mayDependOn, through `public`;
//   everywhere:   no dependency cycles.
// Run: npx depcruise --config .dependency-cruiser.cjs apps libs tools
const { buildRules } = require("./tools/quality/js-ts/boundary-rules.cjs");

module.exports = {
  forbidden: buildRules(__dirname),
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^(apps|libs)/[^/]+/(dist|coverage|playwright-report|test-results)/" },
    tsPreCompilationDeps: true,
    combinedDependencies: false,
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"],
      conditionNames: ["import", "require", "node", "default"],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
