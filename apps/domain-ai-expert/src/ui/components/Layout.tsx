// The three-column view of a loaded session (spec 0009, FR-10, FR-12): options | chat | element, filling
// the window. Each side panel folds to a strip and is resized by dragging its inner edge or with ←/→ on
// it. The rules (sizes, clamping, auto-fold) are in ../panes.ts; this file only wires them to the DOM.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { initialPanes, layout, onWindowWidth, resizeBy, SIZES, toggleFold, type Panes, type ShownPanel, type Side } from "../panes.ts";
import type { PanelSetting } from "../settings.ts";

const KEY_STEP = 16;
const LABEL: Record<Side, string> = { options: "options panel", element: "element panel" };

function useWindowWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}

function ResizeHandle({ side, width, onResize }: { side: Side; width: number; onResize: (start: number, delta: number) => void }) {
  const drag = useRef<{ x: number; width: number } | undefined>(undefined);
  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, width };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    e.preventDefault();
  };
  const move = (e: PointerEvent) => {
    if (drag.current) onResize(drag.current.width, e.clientX - drag.current.x);
  };
  const up = () => {
    drag.current = undefined;
  };
  const key = (e: KeyboardEvent) => {
    const delta = e.key === "ArrowRight" ? KEY_STEP : e.key === "ArrowLeft" ? -KEY_STEP : 0;
    if (delta === 0) return;
    e.preventDefault();
    onResize(width, delta);
  };
  return (
    <div
      class="handle"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize ${LABEL[side]}`}
      aria-valuenow={width}
      aria-valuemin={SIZES[side].min}
      aria-valuemax={SIZES[side].max}
      tabIndex={0}
      data-testid={`handle-${side}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    />
  );
}

interface PanelProps {
  side: Side;
  shown: ShownPanel;
  onFold: () => void;
  onResize: (start: number, delta: number) => void;
  children: ComponentChildren;
}

function Panel({ side, shown, onFold, onResize, children }: PanelProps) {
  const arrow = side === "options" ? ["‹", "›"] : ["›", "‹"];
  if (shown.folded) {
    return (
      <div class={`panel-strip side-${side}`} data-testid={`panel-${side}`}>
        <button type="button" class="fold-panel" aria-label={`Unfold ${LABEL[side]}`} aria-expanded="false" onClick={onFold}>
          {arrow[1]}
        </button>
      </div>
    );
  }
  return (
    <div class={`panel side-${side}`} data-testid={`panel-${side}`}>
      <button type="button" class="fold-panel" aria-label={`Fold ${LABEL[side]}`} aria-expanded="true" onClick={onFold}>
        {arrow[0]}
      </button>
      <div class="panel-body">{children}</div>
      <ResizeHandle side={side} width={shown.width} onResize={onResize} />
    </div>
  );
}

interface LayoutProps {
  options: PanelSetting;
  element: PanelSetting;
  onPanels: (options: PanelSetting, element: PanelSetting) => void;
  optionsPanel: ComponentChildren;
  chat: ComponentChildren;
  /** The element panel's content, or nothing to hide the panel (FR-13). */
  elementPanel: ComponentChildren | undefined;
}

export function Layout({ options, element, onPanels, optionsPanel, chat, elementPanel }: LayoutProps) {
  const windowWidth = useWindowWidth();
  const [panes, setPanes] = useState<Panes>(() => initialPanes(options, element, windowWidth));
  useEffect(() => setPanes((p) => onWindowWidth(p, windowWidth)), [windowWidth]);
  const change = (next: Panes) => {
    setPanes(next);
    onPanels(next.options, next.element);
  };
  const hasElement = Boolean(elementPanel);
  const shown = layout(panes, windowWidth, hasElement);
  const columns = `${shown.options.width}px minmax(0, 1fr) ${shown.element.width}px`;
  const panel = (side: Side, content: ComponentChildren) => (
    <Panel side={side} shown={shown[side]} onFold={() => change(toggleFold(panes, side, windowWidth))} onResize={(start, delta) => change(resizeBy(panes, side, start, delta))}>
      {content}
    </Panel>
  );
  return (
    <div class="layout" style={{ gridTemplateColumns: columns }}>
      {panel("options", optionsPanel)}
      <div class="chat-column" data-testid="chat-column">
        {chat}
      </div>
      {hasElement ? panel("element", elementPanel) : <div />}
    </div>
  );
}
