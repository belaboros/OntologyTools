// The "Grid" section of the details panel (spec 0021 FR-1, FR-2, FR-5, FR-6, FR-9, FR-11; spec 0022 FR-3): converts the
// selected shape to a crossing grid and back, chooses its two classes and how they are shown, moves columns and rows, and lists the
// hidden links and the dots. Native controls, so it works with the keyboard alone. The session decides
// everything it shows.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { BarMove, ClassShapesChoice, GridClassChoice, GridPanel, NewGrid, PanelBar } from "../../session/index.ts";

export interface GridCommands {
  onConvert: (grid: NewGrid) => void;
  onShape: (owner: string) => void;
  onClass: (choice: GridClassChoice) => void;
  onShapes: (choice: ClassShapesChoice) => void;
  onMove: (move: BarMove) => void;
  onCrossing: (dot: { grid: string; column: string; row: string }) => void;
}

type Axis = GridClassChoice["axis"];
type Classes = Pick<NewGrid, Axis>;

const AXES: readonly [Axis, string][] = [
  ["columns", "Columns"],
  ["rows", "Rows"],
];

function ClassChoices({ panel, chosen, onPick }: { panel: GridPanel; chosen: Partial<Classes>; onPick: (axis: Axis, cls: string) => void }) {
  return (
    <div class="grid-classes">
      {AXES.map(([axis, name]) => (
        <label key={axis}>
          <span>{name}</span>
          <select value={chosen[axis]} disabled={!panel.edit.enabled} onChange={(event) => onPick(axis, event.currentTarget.value)}>
            {panel.classes.map((c) => (
              <option key={c.key} value={c.key} selected={c.key === chosen[axis]}>{`${c.label} (${c.parts})`}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

/** The classes picked for a shape that is no grid yet; a class that is no longer on offer is forgotten. */
function usePicked(panel: GridPanel): [Partial<Classes>, (axis: Axis, cls: string) => void] {
  const [picked, setPicked] = useState<Classes | undefined>(undefined);
  const offered = (cls: string) => panel.classes.some((c) => c.key === cls);
  const { columns, rows } = panel;
  if (columns === undefined || rows === undefined) return [{}, () => undefined];
  const chosen = picked && offered(picked.columns) && offered(picked.rows) ? picked : { columns, rows };
  const pick = (axis: Axis, cls: string) => {
    const other: Axis = axis === "columns" ? "rows" : "columns";
    setPicked(chosen[other] === cls ? { columns: chosen.rows, rows: chosen.columns } : { ...chosen, [axis]: cls });
  };
  return [chosen, pick];
}

function ShapeControls({ panel, onConvert }: { panel: GridPanel } & Pick<GridCommands, "onConvert">) {
  const [{ columns, rows }, pick] = usePicked(panel);
  const convert = () => {
    if (columns !== undefined && rows !== undefined) onConvert({ owner: panel.key, columns, rows });
  };
  return (
    <>
      {panel.convert.enabled ? <ClassChoices panel={panel} chosen={{ ...(columns && { columns }), ...(rows && { rows }) }} onPick={pick} /> : null}
      <button type="button" disabled={!panel.convert.enabled} onClick={convert}>
        Convert to grid
      </button>
    </>
  );
}

function BarItem({ bar, onMove }: { bar: PanelBar; onMove: (by: -1 | 1) => void }) {
  return (
    <li data-key={bar.key}>
      <button type="button" data-by="-1" aria-label={`Move ${bar.label} earlier`} disabled={!bar.earlier} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" data-by="1" aria-label={`Move ${bar.label} later`} disabled={!bar.later} onClick={() => onMove(1)}>
        ↓
      </button>
      <span title={bar.key}>{bar.label}</span>
    </li>
  );
}

/** Columns and rows in order. After a move the focus stays with the moved one, so the key can be pressed again. */
function Bars({ panel, onMove }: { panel: GridPanel } & Pick<GridCommands, "onMove">) {
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef<{ bar: string; by: -1 | 1 } | undefined>(undefined);
  useLayoutEffect(() => {
    if (!moved.current) return;
    const { bar, by } = moved.current;
    moved.current = undefined;
    const item = [...(root.current?.querySelectorAll<HTMLElement>("li") ?? [])].find((li) => li.dataset["key"] === bar);
    const buttons = [...(item?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    (buttons.find((b) => b.dataset["by"] === String(by) && !b.disabled) ?? buttons.find((b) => !b.disabled))?.focus();
  }, [panel]);
  const move = (bar: string, by: -1 | 1) => {
    moved.current = { bar, by };
    onMove({ owner: panel.key, bar, by });
  };
  return (
    <div class="grid-bars" ref={root}>
      {AXES.map(([axis, name]) => (
        <section key={axis} aria-label={`Order of the ${axis}`}>
          <h4>{name}</h4>
          <ol>
            {panel.bars[axis].map((bar) => (
              <BarItem key={bar.key} bar={bar} onMove={(by) => move(bar.key, by)} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

const LOOKS: readonly [boolean, string][] = [
  [true, "Class shapes"],
  [false, "Grey text"],
];

/** Class shapes or grey text at the edges. A reason that the section already shows is not repeated. */
function ClassNames({ panel, onShapes }: { panel: GridPanel } & Pick<GridCommands, "onShapes">) {
  const { classShapes, convert } = panel;
  if (!classShapes) return null;
  return (
    <fieldset class="grid-names" disabled={!classShapes.enabled}>
      <legend>Class names</legend>
      {LOOKS.map(([on, name]) => (
        <label key={name}>
          <input type="radio" name="grid-class-names" checked={classShapes.on === on} disabled={!classShapes.enabled} onChange={() => onShapes({ owner: panel.key, on })} />
          {name}
        </label>
      ))}
      {classShapes.reason && classShapes.reason !== convert.reason ? <p class="frame-reason">{classShapes.reason}</p> : null}
    </fieldset>
  );
}

function GridControls({ panel, onShape, onClass, onShapes, onMove, onCrossing }: { panel: GridPanel } & Omit<GridCommands, "onConvert">) {
  const chosen = { ...(panel.columns && { columns: panel.columns }), ...(panel.rows && { rows: panel.rows }) };
  return (
    <>
      <button type="button" disabled={!panel.convert.enabled} onClick={() => onShape(panel.key)}>
        Convert to shape
      </button>
      <ClassChoices panel={panel} chosen={chosen} onPick={(axis, cls) => onClass({ owner: panel.key, axis, class: cls })} />
      <ClassNames panel={panel} onShapes={onShapes} />
      <Bars panel={panel} onMove={onMove} />
      {panel.crossings.length ? (
        <>
          <h4>Dots</h4>
          <ul class="grid-dots">
            {panel.crossings.map(({ column, row, label }) => (
              <li key={`${column} ${row}`}>
                <button type="button" onClick={() => onCrossing({ grid: panel.key, column, row })}>
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {panel.hiddenLinks.length ? (
        <>
          <h4>Hidden links</h4>
          <ul class="grid-links">
            {panel.hiddenLinks.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

export function GridSection({ panel, ...commands }: { panel: GridPanel } & GridCommands) {
  return (
    <section class="grid-section" aria-label="Grid">
      <h3>Grid</h3>
      {panel.convert.reason ? <p class="frame-reason">{panel.convert.reason}</p> : null}
      {panel.isGrid ? <GridControls panel={panel} {...commands} /> : <ShapeControls key={panel.key} panel={panel} onConvert={commands.onConvert} />}
      {panel.notes.map((note) => (
        <p key={note} class="grid-note">
          {note}
        </p>
      ))}
    </section>
  );
}
