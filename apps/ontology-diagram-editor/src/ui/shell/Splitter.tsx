// Resizable side panes (spec 0002 FR-19 - FR-21): a drag handle with a collapse/restore toggle on
// each side of the diagram, and the hook that holds the widths and remembers them in the browser.
import { useEffect, useRef, useState } from "preact/hooks";
import { browserStorage, clampWidths, readWidths, resizePane, saveWidths, togglePane, type PaneWidths, type Side } from "./pane-widths.ts";

export interface SplitterProps {
  side: Side;
  width: number;
  /** Sets the pane to this width (clamped by the caller). */
  onResize: (width: number) => void;
  onToggle: () => void;
}

export function Splitter({ side, width, onResize, onToggle }: SplitterProps) {
  const start = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest("button")) return;
    event.preventDefault();
    const [x0, w0] = [event.clientX, width];
    const move = (e: PointerEvent) => onResize(side === "source" ? w0 + (e.clientX - x0) : w0 - (e.clientX - x0));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const collapsed = width === 0;
  const pointsLeft = side === "source" ? !collapsed : collapsed;
  const name = side === "source" ? "source pane" : "details panel";
  return (
    <div class={`splitter splitter-${side}`} role="separator" aria-orientation="vertical" aria-label={`Resize the ${name}`} onPointerDown={start}>
      <button type="button" class="pane-toggle" onClick={onToggle} title={`${collapsed ? "Show" : "Hide"} the ${name}`} aria-label={`${collapsed ? "Show" : "Hide"} the ${name}`}>
        {pointsLeft ? "‹" : "›"}
      </button>
    </div>
  );
}

/**
 * Pane widths for a workspace element. The widths the user chose are remembered in storage (FR-21);
 * what is shown is those widths clamped to the current window, so narrowing the window for a moment
 * never overwrites them. Only the user's own resize or toggle changes what is remembered.
 */
export function usePaneWidths(workspace: { current: HTMLElement | null }) {
  const measure = () => workspace.current?.clientWidth || window.innerWidth;
  const [chosen, setChosen] = useState<PaneWidths>(() => readWidths(browserStorage(), window.innerWidth));
  const [total, setTotal] = useState(() => window.innerWidth);
  const changed = useRef(false);
  useEffect(() => {
    if (changed.current) saveWidths(browserStorage(), chosen);
  }, [chosen]);
  useEffect(() => {
    const onResize = () => setTotal(measure());
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const choose = (next: (shown: PaneWidths, total: number) => PaneWidths) => {
    changed.current = true;
    setChosen((w) => {
      const t = measure();
      return next(clampWidths(w, t), t);
    });
  };
  return {
    widths: clampWidths(chosen, total),
    resize: (side: Side, width: number) => choose((w, t) => resizePane(w, side, width, t)),
    toggle: (side: Side) => choose((w, t) => togglePane(w, side, t)),
  };
}
