// Public entry point of session: the open document's state (source, graph, the shown visibility
// level, the frame and grid choices of all levels, a layout, unsaved flag and undo/redo history per level, selection, banners), the commands
// that change it, the query of what a copy takes (spec 0003), and the level helpers the shell
// needs (labels, the visible part of the graph).
export {
  currentLayout,
  dismissBanner,
  fileDeleted,
  isUnsaved,
  layoutText,
  levelState,
  markSaved,
  openSession,
  reloadSession,
  saveFailed,
  select,
  selectFromSource,
  showLevel,
  unsavedLevels,
  visibleAt,
  type Banner,
  type BannerKind,
  type HistoryStep,
  type LevelState,
  type OpenInput,
  type Selection,
  type SessionState,
} from "./state.ts";
export { applyEdit, canRedo, canUndo, redo, undo } from "./history.ts";
export { autoLayoutSession, rebaseAutoLayout, rebaseShowLevel } from "./async.ts";
export { convertToFrame, convertToShape, setMember, type MemberChoice } from "./frames.ts";
export { convertGridToShape, convertToGrid, moveBar, setClassShapes, setGridClass, type BarMove, type ClassShapesChoice, type GridClassChoice, type NewGrid } from "./grids.ts";
export { applyNodeLayout, type NodeLayoutChange } from "./node-layout.ts";
export { connectionPanel, resetConnections, type ConnectionPanel } from "./connections.ts";
export { crossingLinks, pruneSelection, selectedNodeKeys, type CrossingSelection } from "./selection.ts";
export { framePanel, type FramePanel, type FramePanelMember } from "./frame-panel.ts";
export { crossingPanel, gridPanel, type CrossingPanel, type GridPanel, type PanelBar, type PanelCrossing } from "./grid-panel.ts";
export type { Offer } from "./reasons.ts";
export { partToCopy, type CopyPart, type CopyRefusal } from "./copy.ts";
export { visibleGraph, LEVELS, levelLabel } from "../model/index.ts";
export type { DiagramDocument, LevelFiles, LevelOrigin, LoadOptions, LoadReport, ParseError } from "../codec/index.ts";
export type * from "../model/index.ts";
