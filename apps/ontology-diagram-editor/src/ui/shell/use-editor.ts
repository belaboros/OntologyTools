// The shell's controller hook: holds the session state and wires its commands to the server API,
// confirmations (FR-17), the file watch (FR-19), the viewport (FR-23) and the visibility level
// (spec 0002 FR-2, FR-10, FR-11: one layout file per level, every unsaved level saved) and Copy for
// draw.io with its self-dismissing notice (spec 0003 FR-15, FR-16).
import { useEffect, useRef, useState } from "preact/hooks";
import type { WatchEvent } from "../../api/index.ts";
import {
  applyEdit,
  applyNodeLayout,
  autoLayoutSession,
  convertToFrame,
  convertGridToShape,
  convertToGrid,
  convertToShape,
  rebaseAutoLayout,
  rebaseShowLevel,
  currentLayout,
  dismissBanner,
  fileDeleted,
  isUnsaved,
  layoutText,
  markSaved,
  moveBar,
  openSession,
  redo,
  reloadSession,
  resetConnections,
  saveFailed,
  select,
  selectFromSource,
  setClassShapes,
  setGridClass,
  setMember,
  showLevel,
  undo,
  unsavedLevels,
  visibleAt,
  type BannerKind,
  type Layout,
  type Level,
  type LevelFiles,
  type LoadOptions,
  type MemberChoice,
  type SessionState,
  type Selection,
} from "../../session/index.ts";
import { centerOn, DEFAULT_NODE_LAYOUT, drawnDiagram, fitView, IDENTITY, layOutEdges, layOutNodes, rightAngledAlgorithm, ROUTING_ALGORITHM, zoomAt, type NodeLayoutOptions, type Size, type Viewport } from "../diagram/index.ts";
import type { ApiClient } from "./api-client.ts";
import { copyForDrawio } from "./copy.ts";
import type { GridCommands } from "./GridSection.tsx";

export interface EditorOptions {
  client: ApiClient;
  load: LoadOptions;
  confirm: (message: string) => boolean;
  paneSize: () => Size;
}

const UNSAVED_QUESTION = "You have unsaved layout changes. Discard them?";
const ALL_LEVELS: readonly Level[] = [1, 2, 3, 4];
/** How long a notice stays (spec 0003 FR-15). */
export const NOTICE_MS = 4000;
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error));
/** The layout stays as it was, for example if edge-layouter refuses its input (spec 0025). */
const changeFailed = (error: unknown) => `The change could not be made: ${errorText(error)}`;

interface Ctx {
  current: { current: SessionState | undefined };
  opts: { current: EditorOptions };
  unwatch: { current: (() => void) | undefined };
  setSession: (next: SessionState | undefined) => void;
  update: (change: (s: SessionState) => SessionState) => void;
  setProblem: (problem: string | undefined) => void;
  setViewport: (viewport: Viewport) => void;
  fit: () => void;
}

/** Opening, watching and saving a file. */
function fileCommands(ctx: Ctx) {
  const { current, opts, unwatch, setSession, update, setProblem, setViewport, fit } = ctx;
  const askIfUnsaved = () => !current.current || !isUnsaved(current.current) || opts.current.confirm(UNSAVED_QUESTION);

  const onWatch = async (event: WatchEvent) => {
      const s = current.current;
      if (!s) return;
      if (event === "deleted") return setSession(fileDeleted(s));
      if (isUnsaved(s) && !opts.current.confirm("The ontology changed on disk. Reload it? Unsaved layout changes of removed elements are lost.")) return;
      try {
        const file = await opts.current.client.readFile(s.path);
        if (current.current?.path === s.path) setSession(await reloadSession(current.current, file.text, opts.current.load));
      } catch (error) {
        setProblem(`Reload failed: ${errorText(error)}`);
      }
    };

    const readFiles = async (path: string): Promise<LevelFiles> => {
      const texts = await Promise.all(ALL_LEVELS.map((level) => opts.current.client.readLayout(path, level)));
      const files: LevelFiles = {};
      ALL_LEVELS.forEach((level, i) => {
        if (texts[i] !== undefined) files[level] = texts[i];
      });
      return files;
    };

    const openFile = async (path: string): Promise<boolean> => {
      if (!askIfUnsaved()) return false;
      try {
        const { client, load } = opts.current;
        const [file, files] = await Promise.all([client.readFile(path), readFiles(path)]);
        const opened = await openSession({ path, text: file.text, files }, load);
        unwatch.current?.();
        unwatch.current = client.watch(path, (e) => void onWatch(e));
        setProblem(undefined);
        setSession(opened);
        setViewport(IDENTITY);
        fit();
        history.replaceState(null, "", `#file=${encodeURIComponent(path)}`);
        return true;
      } catch (error) {
        setProblem(`Could not open ${path}: ${errorText(error)}`);
        return false;
      }
    };

    /** Writes one level's file; a failure is reported for that level only (NFR reliability). */
    const saveLevel = async (s: SessionState, level: Level) => {
      const text = layoutText(s, level);
      try {
        await opts.current.client.saveLayout(s.path, level, text);
        update((latest) => markSaved(latest, level, text));
      } catch (error) {
        update((latest) => saveFailed(latest, level, errorText(error)));
      }
    };

    const save = async () => {
      const s = current.current;
      if (!s?.graph) return;
      await Promise.all(unsavedLevels(s).map((level) => saveLevel(s, level)));
    };

  return { openFile, save };
}

/** The commands of the panel's grid section (spec 0021). */
function gridCommands(update: Ctx["update"], load: () => LoadOptions): GridCommands {
  return {
    onConvert: (grid) => update((s) => convertToGrid(s, grid, load())),
    onShape: (owner) => update((s) => convertGridToShape(s, owner, load())),
    onClass: (choice) => update((s) => setGridClass(s, choice, load())),
    onShapes: (choice) => update((s) => setClassShapes(s, choice, load())),
    onMove: (move) => update((s) => moveBar(s, move, load())),
    onCrossing: (dot) => update((s) => select(s, { kind: "crossing", ...dot })),
  };
}

/** A short message that disappears by itself after NOTICE_MS. */
function useNotice() {
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = (text: string) => {
    clearTimeout(timer.current);
    setNotice(text);
    timer.current = setTimeout(() => setNotice(undefined), NOTICE_MS);
  };
  return { notice, show };
}

/** Changes of the session. If one fails, everything stays as it was and the banner says why. */
function stateCommands(current: Ctx["current"], show: Ctx["setSession"], setProblem: Ctx["setProblem"]) {
  const setSession = (next: SessionState | undefined) => {
    current.current = next;
    show(next);
  };
  const update = (change: (s: SessionState) => SessionState) => {
    if (!current.current) return;
    try {
      setSession(change(current.current));
    } catch (error) {
      setProblem(changeFailed(error));
    }
  };
  /** For a command that finishes later. */
  const attempt = async (command: (before: SessionState) => Promise<void>) => {
    if (!current.current) return;
    try {
      await command(current.current);
    } catch (error) {
      setProblem(changeFailed(error));
    }
  };
  return { setSession, update, attempt };
}

interface LayoutCtx extends Pick<Ctx, "current" | "opts" | "setSession" | "update" | "fit"> {
  attempt: (command: (before: SessionState) => Promise<void>) => Promise<void>;
}

/**
 * Layout Edges (spec 0028) with its algorithm, which also routes the arrows of a dragged shape, and Layout Nodes
 * (spec 0030) with its options, of which Edges also decides how right-angled arrows bend.
 */
function useLayouts({ current, opts, setSession, update, attempt, fit }: LayoutCtx) {
  const [algorithm, setAlgorithm] = useState(ROUTING_ALGORITHM);
  const [nodeLayout, setNodeLayout] = useState(DEFAULT_NODE_LAYOUT);
  const isRunning = useRef(false);
  const sharpBends = nodeLayout.edges === "sharp";
  const routeAll = (chosen: string) => {
    setAlgorithm(chosen);
    update((s) => applyEdit(s, (layout) => layOutEdges(visibleAt(s), layout, opts.current.load, { algorithm: chosen, sharpBends })));
  };
  const placeAll = async (before: SessionState) => {
    const { load, paneSize } = opts.current;
    const result = await layOutNodes({ graph: visibleAt(before), layout: currentLayout(before), look: load, options: nodeLayout, routing: { algorithm, sharpBends }, pane: paneSize(), elk: load.elk });
    const next = current.current && applyNodeLayout(current.current, before, result, load);
    if (!next) return;
    setSession(next);
    setAlgorithm(rightAngledAlgorithm());
    fit();
  };
  /** One at a time: a second press while ELK works does nothing. */
  const placeOnce = async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    await attempt(placeAll);
    isRunning.current = false;
  };
  return { algorithm, sharpBends, layOutEdges: routeAll, nodeLayout, setNodeLayout: (options: NodeLayoutOptions) => setNodeLayout(options), layOutNodes: placeOnce };
}

export function useEditor(options: EditorOptions) {
  const [session, setSessionState] = useState<SessionState | undefined>(undefined);
  const [viewport, setViewport] = useState<Viewport>(IDENTITY);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const notice = useNotice();
  const current = useRef<SessionState | undefined>(undefined);
  const opts = useRef(options);
  opts.current = options;
  const unwatch = useRef<(() => void) | undefined>(undefined);

  const { setSession, update, attempt } = stateCommands(current, setSessionState, setProblem);
  const fit = () => {
    const pane = opts.current.paneSize();
    const s = current.current;
    if (!s?.graph || pane.w <= 0 || pane.h <= 0) return;
    const { guide, measure } = opts.current.load;
    setViewport(fitView(drawnDiagram(visibleAt(s), currentLayout(s), guide, measure), pane));
  };

  const layouts = useLayouts({ current, opts, setSession, update, attempt, fit });
  const { openFile, save } = fileCommands({ current, opts, unwatch, setSession, update, setProblem, setViewport, fit });

  /** Copy for draw.io (spec 0003): the session is only read; writeText runs before any await. */
  const copy = async () => {
    const s = current.current;
    if (!s?.graph) return;
    const result = await copyForDrawio(s, opts.current.load.guide, typeof navigator === "undefined" ? undefined : navigator.clipboard, opts.current.load.measure);
    if ("error" in result) setProblem(result.error);
    else notice.show(result.notice);
  };

  const centerOnKey = (key: string) => {
    const box = current.current && currentLayout(current.current).nodes[key];
    const pane = opts.current.paneSize();
    if (box && pane.w > 0) setViewport((vp) => centerOn(vp, box, pane));
  };

  useEffect(() => () => unwatch.current?.(), []);

  return {
    session,
    viewport,
    ...layouts,
    problem,
    notice: notice.notice,
    copy,
    setViewport,
    openFile,
    save,
    fit,
    zoom: (factor: number) => {
      const pane = opts.current.paneSize();
      setViewport((vp) => zoomAt(vp, factor, [pane.w / 2, pane.h / 2]));
    },
    edit: (fn: (layout: Layout) => Layout) => update((s) => applyEdit(s, fn)),
    convertFrame: (key: string, toFrame: boolean) => update((s) => (toFrame ? convertToFrame : convertToShape)(s, key, opts.current.load)),
    setMember: (choice: MemberChoice) => update((s) => setMember(s, choice, opts.current.load)),
    resetConnections: (key: string) => update((s) => resetConnections(s, key, opts.current.load)),
    grid: gridCommands(update, () => opts.current.load),
    undo: () => update((s) => undo(s, opts.current.load)),
    redo: () => update((s) => redo(s, opts.current.load)),
    // Async commands apply their result to the state at the time they finish, so edits made
    // meanwhile are kept (review T25).
    autoLayout: () =>
      attempt(async (before) => {
        const result = await autoLayoutSession(before, opts.current.load);
        if (!current.current) return;
        setSession(rebaseAutoLayout(current.current, before, result));
        fit();
      }),
    showLevel: (level: Level) =>
      attempt(async (before) => {
        const shown = await showLevel(before, level, opts.current.load);
        if (current.current) setSession(rebaseShowLevel(current.current, shown, opts.current.load));
      }),
    select: (selection: Selection | undefined) => update((s) => select(s, selection)),
    selectAndCenter: (key: string) => {
      const s = current.current;
      if (!s?.graph) return;
      const next = selectFromSource(s, key);
      setSession(next);
      if (next.selection?.kind === "nodes") centerOnKey(key);
    },
    dismiss: (kind: BannerKind) => update((s) => dismissBanner(s, kind)),
    dismissProblem: () => setProblem(undefined),
    isUnsaved: () => (current.current ? isUnsaved(current.current) : false),
  };
}

export type Editor = ReturnType<typeof useEditor>;
