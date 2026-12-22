// The split button "Layout Edges" (spec 0028): the button routes all arrows with the chosen algorithm, "▾" opens
// the list of algorithms, and choosing one routes the arrows with it at once. It works as the one in DiagramLayout.
import { useEffect, useRef, useState } from "preact/hooks";
import type { RoutingAlgorithm } from "../diagram/index.ts";

export interface LayoutEdgesButtonProps {
  algorithms: readonly RoutingAlgorithm[];
  /** Id of the chosen algorithm. */
  algorithm: string;
  disabled: boolean;
  onLayout: (algorithm: string) => void;
}

/** The key's new position in a list of `count` entries; undefined for a key that doesn't move. */
function nextIndex(key: string, index: number, count: number): number | undefined {
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : undefined;
}

interface AlgorithmMenuProps extends Omit<LayoutEdgesButtonProps, "disabled"> {
  onClose: () => void;
}

function AlgorithmMenu({ algorithms, algorithm, onLayout, onClose }: AlgorithmMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  const entries = () => [...(menu.current?.querySelectorAll("button") ?? [])];
  useEffect(() => {
    entries()[Math.max(0, algorithms.findIndex(({ id }) => id === algorithm))]?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent) => {
    const all = entries();
    const to = nextIndex(event.key, all.indexOf(document.activeElement as HTMLButtonElement), all.length);
    if (to === undefined) return;
    event.preventDefault();
    all[to]?.focus();
  };
  return (
    <div class="split-menu" role="menu" aria-label="Algorithms" ref={menu} onKeyDown={onKeyDown}>
      {algorithms.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          role="menuitemradio"
          aria-checked={id === algorithm}
          tabIndex={-1}
          onClick={() => {
            onClose();
            onLayout(id);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function LayoutEdgesButton({ algorithms, algorithm, disabled, onLayout }: LayoutEdgesButtonProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPress = (event: Event) => {
      if (!frame.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, [isOpen]);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isOpen || (event.key !== "Escape" && event.key !== "Tab")) return;
    if (event.key === "Escape") event.preventDefault();
    close();
  };
  const name = algorithms.find(({ id }) => id === algorithm)?.name ?? algorithm;
  return (
    <span class="split" ref={frame} onKeyDown={onKeyDown}>
      <button type="button" disabled={disabled} title={`Route all arrows: ${name}`} onClick={() => onLayout(algorithm)}>
        Layout Edges
      </button>
      <button type="button" ref={trigger} disabled={disabled} aria-label="Choose the algorithm" aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        ▾
      </button>
      {isOpen ? <AlgorithmMenu algorithms={algorithms} algorithm={algorithm} onLayout={onLayout} onClose={close} /> : null}
    </span>
  );
}
