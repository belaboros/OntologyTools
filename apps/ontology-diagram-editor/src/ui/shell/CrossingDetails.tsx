// The details panel of a selected dot (spec 0021 FR-5): the links behind it. Choosing one highlights only that
// link in the source; choosing it again highlights all of them. The last button leads back to the grid, so the
// next dot can be reached with the keyboard.
import type { CrossingPanel, Selection } from "../../session/index.ts";

export function CrossingDetails({ panel, onSelect }: { panel: CrossingPanel; onSelect: (selection: Selection) => void }) {
  const dot = { kind: "crossing" as const, ...panel.dot };
  return (
    <div class="crossing-details">
      <h2>{panel.title}</h2>
      <ul class="crossing-links">
        {panel.links.map((link) => (
          <li key={link.key}>
            <button type="button" aria-pressed={link.chosen} onClick={() => onSelect(link.chosen ? dot : { ...dot, link: link.key })}>
              {link.label}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onSelect({ kind: "nodes", keys: [panel.dot.grid] })}>{`Grid ${panel.gridLabel}`}</button>
    </div>
  );
}
