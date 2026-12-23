// A split button of the toolbar (spec 0028, spec 0030): the button runs its command, "▾" opens a list of choices.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

export interface SplitButtonProps {
  label: string;
  title: string;
  disabled: boolean;
  onPress: () => void;
  /** The name of "▾". */
  menuLabel: string;
  /** The list, while it is open. */
  children: (close: () => void) => ComponentChildren;
}

export function SplitButton({ label, title, disabled, onPress, menuLabel, children }: SplitButtonProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (event: Event) => {
      if (!frame.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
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
  return (
    <span class="split" ref={frame} onKeyDown={onKeyDown}>
      <button type="button" disabled={disabled} title={title} onClick={onPress}>
        {label}
      </button>
      <button type="button" ref={trigger} disabled={disabled} aria-label={menuLabel} aria-haspopup="menu" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        ▾
      </button>
      {isOpen ? children(close) : null}
    </span>
  );
}

/** The key's new position in a list of `count` entries; undefined for a key that doesn't move. */
function nextIndex(key: string, index: number, count: number): number | undefined {
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  return key === "End" ? count - 1 : undefined;
}

/** The list: the arrow keys move in it, and the first chosen entry gets the focus when it opens. */
export function SplitMenu({ label, children }: { label: string; children: ComponentChildren }) {
  const menu = useRef<HTMLDivElement>(null);
  const entries = () => [...(menu.current?.querySelectorAll("button") ?? [])];
  useEffect(() => {
    const all = entries();
    (all.find((entry) => entry.getAttribute("aria-checked") === "true") ?? all[0])?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent) => {
    const all = entries();
    const to = nextIndex(event.key, all.indexOf(document.activeElement as HTMLButtonElement), all.length);
    if (to === undefined) return;
    event.preventDefault();
    all[to]?.focus();
  };
  return (
    <div class="split-menu" role="menu" aria-label={label} ref={menu} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}

export function RadioEntry({ label, checked, onChoose }: { label: string; checked: boolean; onChoose: () => void }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} tabIndex={-1} onClick={onChoose}>
      {label}
    </button>
  );
}
