// The app shell: two panes (source left, diagram right, FR-3) and the details panel, separated by
// resizable handles (spec 0002 FR-19 - FR-21), toolbar, file browser, banners and keyboard
// shortcuts, wired to the session and the server API.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { svgNameFor, type SessionInfo } from "../../api/index.ts";
import type { DesignGuide } from "../../guide/index.ts";
import { canRedo, canUndo, connectionPanel, crossingLinks, crossingPanel, currentLayout, framePanel, gridPanel, levelLabel, unsavedLevels, visibleAt, type LoadOptions, type SessionState, type Selection, type SourceRange } from "../../session/index.ts";
import { DiagramView, downloadSvg, drawnDiagram, toSvg, type DiagramSelection } from "../diagram/index.ts";
import { SourceView } from "../source/index.ts";
import type { ApiClient } from "./api-client.ts";
import { DetailsPanel, highlightedRanges } from "./DetailsPanel.tsx";
import { FileBrowser } from "./FileBrowser.tsx";
import { Toolbar, type ToolbarProps } from "./Toolbar.tsx";
import { HANDLE } from "./pane-widths.ts";
import { Splitter, usePaneWidths } from "./Splitter.tsx";
import { useEditor, type Editor } from "./use-editor.ts";

export interface AppProps {
  client: ApiClient;
  measure: LoadOptions["measure"];
  elk?: LoadOptions["elk"];
  confirm?: (message: string) => boolean;
}

function initialPath(fromServer: string | undefined): string | undefined {
  const match = /^#file=(.+)$/.exec(window.location.hash);
  return match ? decodeURIComponent(match[1]!) : fromServer;
}

function highlighted(session: SessionState): SourceRange[] {
  return session.graph ? highlightedRanges(session.graph, session.selection, crossingLinks(visibleAt(session), session.selection)) : [];
}

function useShortcuts(editor: Editor) {
  const latest = useRef(editor);
  latest.current = editor;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        void latest.current.save();
      } else if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) latest.current.redo();
        else latest.current.undo();
      }
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!latest.current.isUnsaved()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, []);
}

function Banners({ editor }: { editor: Editor }) {
  const banners = editor.session?.banners ?? [];
  return (
    <div class="banners">
      {editor.problem ? (
        <div class="banner banner-error">
          {editor.problem} <button type="button" onClick={editor.dismissProblem}>×</button>
        </div>
      ) : null}
      {editor.notice ? (
        <div class="banner banner-info" role="status">
          {editor.notice}
        </div>
      ) : null}
      {banners.map((b) => (
        <div key={`${b.kind} ${b.level ?? ""}`} class={`banner banner-${b.kind}`}>
          {b.message} <button type="button" onClick={() => editor.dismiss(b.kind)} aria-label="Dismiss">×</button>
        </div>
      ))}
    </div>
  );
}

/** What the diagram draws with: the design guide and the text measurer. */
interface Look {
  guide: DesignGuide;
  measure: LoadOptions["measure"];
}

function DiagramPane({ editor, session, look }: { editor: Editor; session: SessionState; look: Look }) {
  if (!session.graph) {
    return (
      <div class="parse-error">
        <h2>The file is not valid Turtle</h2>
        <p>
          Line {session.parseError?.line}: {session.parseError?.message}
        </p>
      </div>
    );
  }
  const sel = session.selection;
  const selection: DiagramSelection = sel?.kind === "nodes" || sel?.kind === "edge" || sel?.kind === "crossing" ? sel : undefined;
  return (
    <DiagramView
      graph={visibleAt(session)}
      emptyMessage={`Nothing to draw at level ${levelLabel(session.level)}. Choose a higher level to see more.`}
      layout={currentLayout(session)}
      guide={look.guide}
      measure={look.measure}
      selection={selection}
      algorithm={editor.algorithm}
      sharpBends={editor.sharpBends}
      viewport={editor.viewport}
      onSelect={(s: DiagramSelection) => editor.select(s)}
      onEdit={editor.edit}
      onViewport={editor.setViewport}
      onCopy={() => void editor.copy()}
    />
  );
}

interface WorkspaceProps {
  editor: Editor;
  session: SessionState;
  pane: { current: HTMLDivElement | null };
  look: Look;
}

function Details({ editor, session }: { editor: Editor; session: SessionState }) {
  if (!session.graph) return null;
  const panel = framePanel(session);
  const frame = panel && { panel, onConvert: editor.convertFrame, onMember: editor.setMember };
  const gridContent = gridPanel(session);
  const grid = gridContent && { panel: gridContent, ...editor.grid };
  const connectionContent = connectionPanel(session);
  const connection = connectionContent && { panel: connectionContent, onReset: editor.resetConnections };
  return (
    <DetailsPanel
      graph={session.graph}
      selection={session.selection}
      onSelect={(s: Selection) => editor.select(s)}
      frame={frame}
      grid={grid}
      crossing={crossingPanel(session)}
      connection={connection}
    />
  );
}

function Workspace({ editor, session, pane, look }: WorkspaceProps) {
  const main = useRef<HTMLElement>(null);
  const panes = usePaneWidths(main);
  const { source, details } = panes.widths;
  const columns = `${source}px ${HANDLE}px minmax(0, 1fr) ${HANDLE}px ${details}px`;
  return (
    <main class="workspace" ref={main} style={{ gridTemplateColumns: columns }}>
      <div class="pane pane-source">
        <SourceView text={session.text} lines={session.graph?.highlight} highlighted={highlighted(session)} lineIndex={session.graph?.lineIndex} onSelect={editor.selectAndCenter} />
      </div>
      <Splitter side="source" width={source} onResize={(w) => panes.resize("source", w)} onToggle={() => panes.toggle("source")} />
      <div class="pane pane-diagram" ref={pane}>
        <DiagramPane editor={editor} session={session} look={look} />
      </div>
      <Splitter side="details" width={details} onResize={(w) => panes.resize("details", w)} onToggle={() => panes.toggle("details")} />
      <div class="pane pane-details">
        <Details editor={editor} session={session} />
      </div>
    </main>
  );
}

function toolbarProps(editor: Editor, onOpen: () => void, onExport: () => void): ToolbarProps {
  const session = editor.session;
  return {
    fileName: session?.path,
    level: session?.level ?? 1,
    unsavedLevels: session ? unsavedLevels(session) : [],
    hasDiagram: Boolean(session?.graph),
    algorithm: editor.algorithm,
    nodeLayout: editor.nodeLayout,
    canUndo: session ? canUndo(session) : false,
    canRedo: session ? canRedo(session) : false,
    onOpen,
    onLevel: (level) => void editor.showLevel(level),
    onAutoLayout: () => void editor.autoLayout(),
    onLayoutNodes: () => void editor.layOutNodes(),
    onNodeLayout: editor.setNodeLayout,
    onLayoutEdges: editor.layOutEdges,
    onUndo: editor.undo,
    onRedo: editor.redo,
    onSave: () => void editor.save(),
    onFit: editor.fit,
    onZoom: editor.zoom,
    onExport,
    onCopy: () => void editor.copy(),
  };
}

/**
 * The app: first gets the session info, which carries the design guide the server checked
 * (spec 0007 FR-1), then shows the editor. Without a guide it shows only an error banner.
 */
export function App(props: AppProps) {
  const [info, setInfo] = useState<SessionInfo | undefined>(undefined);
  const [failure, setFailure] = useState<string | undefined>(undefined);
  useEffect(() => {
    props.client.session().then(
      (answer) => (answer.guide ? setInfo(answer) : setFailure("the server sent no design guide")),
      (error: unknown) => setFailure(error instanceof Error ? error.message : String(error)),
    );
  }, [props.client]);
  if (failure) {
    return (
      <div class="app">
        <div class="banners">
          <div class="banner banner-error" role="alert">
            Cannot start the editor: {failure}
          </div>
        </div>
      </div>
    );
  }
  return info ? <EditorApp {...props} info={info} /> : <div class="app" />;
}

function EditorApp({ client, measure, elk, confirm = (m) => window.confirm(m), info }: AppProps & { info: SessionInfo }) {
  const pane = useRef<HTMLDivElement>(null);
  const [browsing, setBrowsing] = useState(false);
  const look: Look = { guide: info.guide, measure };
  const load: LoadOptions = elk ? { ...look, elk } : look;
  const paneSize = () => ({ w: pane.current?.clientWidth ?? 0, h: pane.current?.clientHeight ?? 0 });
  const editor = useEditor({ client, load, confirm, paneSize });
  useShortcuts(editor);
  useEffect(() => {
    const path = initialPath(info.initialFile);
    if (!path) setBrowsing(true);
    else void editor.openFile(path).then((opened) => opened || setBrowsing(true));
  }, [client]);
  const session = editor.session;
  // Fit once a newly opened file or another level (spec 0029) is on the page: only then are the panes there, and as
  // high as the banners leave them.
  useLayoutEffect(() => {
    if (session?.graph) editor.fit();
  }, [session?.path, session?.level, Boolean(session?.graph)]);
  const pick = async (path: string) => {
    if (await editor.openFile(path)) setBrowsing(false);
  };
  const exportDiagram = () => {
    if (session?.graph) downloadSvg(toSvg(drawnDiagram(visibleAt(session), currentLayout(session), look.guide, look.measure)), svgNameFor(session.path));
  };
  return (
    <div class="app">
      <Toolbar {...toolbarProps(editor, () => setBrowsing(true), exportDiagram)} />
      <Banners editor={editor} />
      {browsing ? <FileBrowser client={client} root={info.root} onPick={(p) => void pick(p)} onClose={session ? () => setBrowsing(false) : undefined} /> : null}
      {session ? <Workspace editor={editor} session={session} pane={pane} look={look} /> : null}
    </div>
  );
}
