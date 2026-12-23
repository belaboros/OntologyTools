// Toolbar (plan "UI behaviour"): Open…, Save, the visibility level selector (spec 0002 FR-2), Layout Nodes 0
// (the auto-layout; spec 0031), Layout Nodes (spec 0030), Layout Edges (spec 0028), Undo, Redo, Fit, Zoom −/+,
// Export SVG, Copy for draw.io (spec 0003 FR-6), and the file name with the unsaved marker for the current level and
// the other levels (FR-17; spec 0002 FR-10).
import { LEVELS, type Level } from "../../session/index.ts";
import { routingAlgorithms, type NodeLayoutOptions } from "../diagram/index.ts";
import { LayoutEdgesButton } from "./LayoutEdgesButton.tsx";
import { LayoutNodesButton } from "./LayoutNodesButton.tsx";

export interface ToolbarProps {
  fileName?: string | undefined;
  level: Level;
  /** Levels with unsaved changes. */
  unsavedLevels: readonly Level[];
  hasDiagram: boolean;
  /** The chosen algorithm of Layout Edges. */
  algorithm: string;
  /** The chosen options of Layout Nodes. */
  nodeLayout: NodeLayoutOptions;
  canUndo: boolean;
  canRedo: boolean;
  onOpen: () => void;
  onLevel: (level: Level) => void;
  onAutoLayout: () => void;
  onLayoutNodes: () => void;
  onNodeLayout: (options: NodeLayoutOptions) => void;
  onLayoutEdges: (algorithm: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onFit: () => void;
  onZoom: (factor: number) => void;
  onExport: () => void;
  onCopy: () => void;
}

/** "● unsaved (also L2)" when the shown level is unsaved, "L1, L2 unsaved" when only others are. */
function UnsavedMarker({ level, unsavedLevels }: { level: Level; unsavedLevels: readonly Level[] }) {
  if (!unsavedLevels.length) return null;
  const others = unsavedLevels.filter((l) => l !== level).map((l) => `L${l}`);
  if (unsavedLevels.includes(level)) {
    return (
      <span class="unsaved current" title="Unsaved layout changes at this level">
        {` ● unsaved${others.length ? ` (also ${others.join(", ")})` : ""}`}
      </span>
    );
  }
  return (
    <span class="unsaved" title="Unsaved layout changes at other levels">
      {` ○ ${others.join(", ")} unsaved`}
    </span>
  );
}

export function Toolbar(p: ToolbarProps) {
  const noDiagram = !p.hasDiagram;
  return (
    <header class="toolbar">
      <button type="button" onClick={p.onOpen}>
        Open…
      </button>
      <button type="button" onClick={p.onSave} disabled={noDiagram} title="Save layout (Cmd/Ctrl-S)">
        Save
      </button>
      <label class="level-picker">
        Level{" "}
        <select class="level" value={String(p.level)} disabled={noDiagram} onChange={(e) => p.onLevel(Number(e.currentTarget.value) as Level)}>
          {LEVELS.map((l) => (
            <option key={l.level} value={String(l.level)}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={p.onAutoLayout} disabled={noDiagram}>
        Layout Nodes 0
      </button>
      <LayoutNodesButton options={p.nodeLayout} disabled={noDiagram} onOptions={p.onNodeLayout} onLayout={p.onLayoutNodes} />
      <LayoutEdgesButton algorithms={routingAlgorithms()} algorithm={p.algorithm} disabled={noDiagram} onLayout={p.onLayoutEdges} />
      <button type="button" onClick={p.onUndo} disabled={!p.canUndo} title="Undo (Cmd/Ctrl-Z)">
        Undo
      </button>
      <button type="button" onClick={p.onRedo} disabled={!p.canRedo} title="Redo (Cmd/Ctrl-Shift-Z)">
        Redo
      </button>
      <span class="sep" />
      <button type="button" onClick={p.onFit} disabled={noDiagram}>
        Fit
      </button>
      <button type="button" onClick={() => p.onZoom(1 / 1.25)} disabled={noDiagram} title="Zoom out" aria-label="Zoom out">
        −
      </button>
      <button type="button" onClick={() => p.onZoom(1.25)} disabled={noDiagram} title="Zoom in" aria-label="Zoom in">
        +
      </button>
      <button type="button" onClick={p.onExport} disabled={noDiagram}>
        Export SVG
      </button>
      <button type="button" onClick={p.onCopy} disabled={noDiagram} title="Copy for draw.io (Cmd/Ctrl-C)">
        Copy for draw.io
      </button>
      <span class="file-name">
        <span class="path" title={p.fileName}>
          {p.fileName ?? "No file open"}
        </span>
        <UnsavedMarker level={p.level} unsavedLevels={p.unsavedLevels} />
      </span>
    </header>
  );
}
