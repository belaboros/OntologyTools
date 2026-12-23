// Resizable and maximizable panes for the workbench. Sizes are kept in this browser.
export const paneTools = `<button class="maxb" data-max aria-pressed="false" aria-label="Maximize this pane" title="Maximize this pane">⤢</button>`;
export const gutters = `<div class="gut" data-gut="c0" role="separator" aria-orientation="vertical" aria-label="Resize manual and proposals" tabindex="0" title="Drag to resize, double-click to reset"></div><div class="gut" data-gut="c1" role="separator" aria-orientation="vertical" aria-label="Resize proposals and picture" tabindex="0" title="Drag to resize, double-click to reset"></div><div class="gut" data-gut="r0" role="separator" aria-orientation="horizontal" aria-label="Resize picture and file" tabindex="0" title="Drag to resize, double-click to reset"></div>`;

const KEY = "um2o-panes";
interface Sizes { c: number[]; r: number[] }
const START: Sizes = { c: [1, 0.95, 1.1], r: [1, 1] };
const MIN = { c: 240, r: 130 };

export function setupPanes(main: HTMLElement, onResize: () => void): void {
  let sizes: Sizes = structuredClone(START);
  try { sizes = { ...sizes, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Sizes>) }; } catch { /* no saved sizes */ }
  const apply = (): void => {
    [...sizes.c, ...sizes.r].forEach((v, i) => main.style.setProperty(["--c1", "--c2", "--c3", "--r1", "--r2"][i], `${v}fr`));
    try { localStorage.setItem(KEY, JSON.stringify(sizes)); } catch { /* private window */ }
    onResize();
  };
  const pixels = (axis: "c" | "r"): number[] => {
    const box = (s: string): DOMRect => main.querySelector(s)!.getBoundingClientRect();
    return axis === "c" ? [".p1", ".p2", ".p3"].map((s) => box(s).width) : [".p3", ".p4"].map((s) => box(s).height);
  };
  const move = (axis: "c" | "r", at: number, from: number[], by: number): void => {
    const pair = from[at] + from[at + 1], min = Math.min(MIN[axis], pair / 2);
    const first = Math.min(pair - min, Math.max(min, from[at] + by));
    const next = [...from];
    next[at] = first; next[at + 1] = pair - first;
    const total = next.reduce((a, b) => a + b, 0);
    sizes[axis] = next.map((v) => (v / total) * next.length);
    apply();
  };
  for (const gut of main.querySelectorAll<HTMLElement>("[data-gut]")) {
    const axis = gut.dataset.gut![0] as "c" | "r", at = Number(gut.dataset.gut![1]);
    gut.addEventListener("pointerdown", (e) => {
      e.preventDefault(); gut.setPointerCapture(e.pointerId); gut.classList.add("on");
      const from = pixels(axis), start = axis === "c" ? e.clientX : e.clientY;
      const drag = (m: PointerEvent): void => move(axis, at, from, (axis === "c" ? m.clientX : m.clientY) - start);
      const stop = (): void => { gut.classList.remove("on"); gut.removeEventListener("pointermove", drag); };
      gut.addEventListener("pointermove", drag);
      gut.addEventListener("lostpointercapture", stop, { once: true });
    });
    gut.addEventListener("dblclick", () => { sizes[axis] = [...START[axis]]; apply(); });
    gut.addEventListener("keydown", (e) => {
      const by = { ArrowLeft: -24, ArrowUp: -24, ArrowRight: 24, ArrowDown: 24 }[e.key];
      if (by) { e.preventDefault(); move(axis, at, pixels(axis), by); }
    });
  }
  const maximize = (pane: Element | null): void => {
    main.classList.toggle("maxed", !!pane);
    for (const p of main.querySelectorAll(".pan")) {
      p.classList.toggle("max", p === pane);
      const b = p.querySelector("[data-max]")!, text = p === pane ? "Back to all panes (Esc)" : "Maximize this pane";
      b.setAttribute("aria-pressed", String(p === pane)); b.setAttribute("aria-label", text); b.setAttribute("title", text);
      b.textContent = p === pane ? "⤡" : "⤢";
    }
    onResize();
  };
  for (const b of main.querySelectorAll<HTMLElement>("[data-max]")) b.addEventListener("click", () => { const p = b.closest(".pan")!; maximize(p.classList.contains("max") ? null : p); });
  document.onkeydown = (e) => { if (e.key === "Escape" && main.classList.contains("maxed") && !document.querySelector("dialog[open]")) maximize(null); };
  apply();
}
