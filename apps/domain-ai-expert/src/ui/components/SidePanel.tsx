// The element side panel: a clicked IRI's stated and inferred triples (FR-16).
import type { ElementView } from "../../api/index.ts";
import { ChainView } from "./Chain.tsx";
import { TripleText, type OnElement } from "./Triple.tsx";

export function SidePanel({ name, view, onElement, onClose }: { name: string; view: ElementView | undefined | null; onElement: OnElement; onClose: () => void }) {
  return (
    <aside class="side-panel" aria-label="Element">
      <header>
        <strong>{view?.label ?? name}</strong> <code>{view?.element ?? name}</code>
        <button type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      {view === null && <p>Loading…</p>}
      {view === undefined && <p>No such element in the ontology.</p>}
      {view && (
        <ul>
          {view.triples.map((t, i) => (
            <li key={i} data-status={t.status}>
              <TripleText triple={t.triple} onElement={onElement} /> <span class="status">{t.status}</span>
              {t.chain && (
                <details>
                  <summary>why</summary>
                  <ChainView chain={t.chain} />
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
