// Public entry point of session: the open document's state (source, graph, the shown visibility
// level, the frame choices of all levels, a layout, unsaved flag and undo/redo history per level, selection, banners), the commands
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
export { pruneSelection, selectedNodeKeys } from "./selection.ts";
export { framePanel, type FramePanel, type FramePanelMember } from "./frame-panel.ts";
export { partToCopy, type CopyPart, type CopyRefusal } from "./copy.ts";
export { visibleGraph, LEVELS, levelLabel } from "../model/index.ts";
export type { DiagramDocument, LevelFiles, LevelOrigin, LoadOptions, LoadReport, ParseError } from "../codec/index.ts";
export type * from "../model/index.ts";
