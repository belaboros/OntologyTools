# Specs

One folder per idea that is being built: `NNNN-slug/` holds `spec.md` (what and why), `plan.md` (how) and `tasks.md` (the steps). The number matches the idea in [../ideas/](../ideas/README.md) and is unique across the repo.

**Where a spec lives depends on its scope** (ADR-0011): specs that span several apps, or change libraries, a dataset contract, the base environment or repo tooling, live here in `docs/specs/`. Specs that concern one app only live in `apps/<app>/docs/specs/`.

This table indexes **every** spec, at both levels.

| #  | Spec | Scope | Status |
|----|------|-------|--------|
| [0001](../../apps/ontology-editor/docs/specs/0001-ontology-drawing-app/spec.md) | Ontology drawing application | ontology-editor | implemented (reviewed 2026-11-30); [plan](../../apps/ontology-editor/docs/specs/0001-ontology-drawing-app/plan.md) done |
| [0002](../../apps/ontology-editor/docs/specs/0002-diagram-editor-visibility-levels-and-layout/spec.md) | Diagram editor: resizable panes, visibility levels and layout tools | ontology-editor | implemented (reviewed 2026-11-30); [plan](../../apps/ontology-editor/docs/specs/0002-diagram-editor-visibility-levels-and-layout/plan.md) done |
| [0003](../../apps/ontology-editor/docs/specs/0003-copy-paste-diagram-into-drawio/spec.md) | Copy-paste the diagram into draw.io | ontology-editor | approved; [plan](../../apps/ontology-editor/docs/specs/0003-copy-paste-diagram-into-drawio/plan.md) approved |
| [0004](../../apps/ontology-editor/docs/specs/0004-draw-hasvalue-restrictions/spec.md) | Draw hasValue restrictions on the diagram | ontology-editor | implemented (reviewed 2026-11-30); [plan](../../apps/ontology-editor/docs/specs/0004-draw-hasvalue-restrictions/plan.md) done |
| [0005](0005-environment-promotion-steps/spec.md) | Model promotion of PlatformResources between environments as steps | system | implemented (reviewed 2026-11-30); [plan](0005-environment-promotion-steps/plan.md) done |
| [0006](../../apps/ontology-editor/docs/specs/0006-draw-containers-from-annotation/spec.md) | Draw annotated part-whole links as containers | ontology-editor | implemented (reviewed 2026-12-01); [plan](../../apps/ontology-editor/docs/specs/0006-draw-containers-from-annotation/plan.md) done |
| [0007](../../apps/ontology-editor/docs/specs/0007-diagram-design-guides/spec.md) | Design guides for diagrams: shapes and lines | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0007-diagram-design-guides/plan.md) done |
| [0008](../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/spec.md) | Domain AI expert: a chat assistant that answers with evidence from an ontology | domain-ai-expert | implemented (reviewed 2026-12-03); [plan](../../apps/domain-ai-expert/docs/specs/0008-domain-ai-expert/plan.md) done |
| [0009](../../apps/domain-ai-expert/docs/specs/0009-readable-answers-and-reasoning-detail/spec.md) | Domain AI expert: readable answers, adjustable reasoning detail, a legend and a three-column full-width layout | domain-ai-expert | implemented; [plan](../../apps/domain-ai-expert/docs/specs/0009-readable-answers-and-reasoning-detail/plan.md) implemented |
| [0010](0010-departments-and-lab-budget/spec.md) | Departments, team membership and the CollectiveLabBudget in the ACME ontology | system | implemented; [plan](0010-departments-and-lab-budget/plan.md) implemented |
| [0011](0011-workload-budget/spec.md) | WorkloadBudget: per-period budget to run PlatformResources in DEV, ACC and PRD (and optionally LAB) | system | approved; [plan](0011-workload-budget/plan.md) approved |
| [0012](0012-fix-ci-pre-commit-job/spec.md) | One green, enforced quality gate: the CI pre-commit job runs every js-ts check | system | implemented (reviewed 2026-12-04); [plan](0012-fix-ci-pre-commit-job/plan.md) done |
| [0013](0013-personal-engineer-budget/spec.md) | PersonalEngineerBudget: a per-person LAB budget for self-education and experimentation | system | implemented; [plan](0013-personal-engineer-budget/plan.md) approved |
| [0015](0015-ontology-as-directory/spec.md) | One directory per ontology version, with its diagrams and UATs, gated on commit | system | implemented (reviewed 2026-12-05); [plan](0015-ontology-as-directory/plan.md) approved |
| [0016](../../apps/ontology-editor/docs/specs/0016-draw-union-domains-and-ranges/spec.md) | Draw union domains and ranges | ontology-editor | implemented (reviewed 2026-12-07); [plan](../../apps/ontology-editor/docs/specs/0016-draw-union-domains-and-ranges/plan.md) approved |
| [0017](0017-uses-platform-service/spec.md) | Show which PlatformServices ProductTeams and Engineers use | system | implemented; [plan](0017-uses-platform-service/plan.md) approved |
| [0019](../../apps/ontology-editor/docs/specs/0019-frames-in-the-layout-files/spec.md) | Frames chosen by the user in the diagram and stored in the layout files | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0019-frames-in-the-layout-files/plan.md) approved |
| [0021](../../apps/ontology-editor/docs/specs/0021-crossing-grid-dual-view/spec.md) | Crossing grid: draw one whole split two ways | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0021-crossing-grid-dual-view/plan.md) approved |
| [0022](../../apps/ontology-editor/docs/specs/0022-grid-axes-as-class-shapes/spec.md) | Crossing grid: the axis names become the class shapes | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0022-grid-axes-as-class-shapes/plan.md) approved |
| [0023](../../apps/ontology-editor/docs/specs/0023-movable-edge-connection-points/spec.md) | Movable connection points of arrows | ontology-editor | implemented (reviewed 2026-12-08); [plan](../../apps/ontology-editor/docs/specs/0023-movable-edge-connection-points/plan.md) approved |
| [0025](../../apps/ontology-editor/docs/specs/0025-npm-diagram-components/spec.md) | Use the diagram editor and edge layouter from npm | ontology-editor | implemented |
| [0026](0026-run-browser-tests-in-ci/spec.md) | Run the browser tests automatically on every pull request | system | implemented; [plan](0026-run-browser-tests-in-ci/plan.md) done |
| [0027](../../apps/ontology-editor/docs/specs/0027-live-reload-and-affected-tests/spec.md) | Live reload and a run of only the affected tests | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0027-live-reload-and-affected-tests/plan.md) approved |
| [0028](../../apps/ontology-editor/docs/specs/0028-layout-edges-button/spec.md) | Layout Edges button with both center-to-center algorithms | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0028-layout-edges-button/plan.md) approved |
| [0029](../../apps/ontology-editor/docs/specs/0029-fit-when-the-level-changes/spec.md) | Fit the diagram when another level is chosen | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0029-fit-when-the-level-changes/plan.md) approved |
| [0030](../../apps/ontology-editor/docs/specs/0030-orthogonal-edges-and-layout-nodes/spec.md) | Orthogonal edges and Layout Nodes | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0030-orthogonal-edges-and-layout-nodes/plan.md) draft |
| [0031](../../apps/ontology-editor/docs/specs/0031-toolbar-improvements/spec.md) | Toolbar improvements | ontology-editor | implemented; [plan](../../apps/ontology-editor/docs/specs/0031-toolbar-improvements/plan.md) draft |
| [0032](0032-start-scripts-with-live-reload/spec.md) | Start scripts with live reload | system | implemented |
