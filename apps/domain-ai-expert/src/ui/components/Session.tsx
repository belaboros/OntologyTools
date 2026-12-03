// The loaded file's header: counts, ignored imports, inconsistency notices (FR-18), the level selector
// and "show technical" (FR-14), new conversation and export (FR-20).
import type { SessionSummary } from "../../api/index.ts";
import { ClashView } from "./Chain.tsx";

export interface Settings {
  level: number;
  showTechnical: boolean;
}

export function Summary({ summary, onChange }: { summary: SessionSummary; onChange: () => void }) {
  return (
    <header class="summary">
      <strong>{summary.file}</strong> · {summary.statedTriples} stated, {summary.inferredTriples} inferred triples, {summary.elements} elements{" "}
      <button type="button" onClick={onChange}>
        Choose another file
      </button>
      {summary.ignoredImports.length > 0 && <p class="note">Imports not followed: {summary.ignoredImports.join(", ")}</p>}
      {summary.inconsistencies.length > 0 && (
        <section class="inconsistent" aria-label="The ontology is inconsistent">
          <strong>The ontology is inconsistent.</strong> Answers that depend on these contradictions say so.
          {summary.inconsistencies.map((c, i) => (
            <ClashView key={i} clash={c} />
          ))}
        </section>
      )}
    </header>
  );
}

const LEVELS = [
  [1, "1 · beginner"],
  [2, "2 · intermediate"],
  [3, "3 · expert"],
] as const;

export function Toolbar({ settings, onSettings, onNew, exportUrl }: { settings: Settings; onSettings: (s: Settings) => void; onNew: () => void; exportUrl: string }) {
  return (
    <div class="toolbar">
      <label>
        Teacher level{" "}
        <select value={String(settings.level)} onChange={(e) => onSettings({ ...settings, level: Number((e.target as HTMLSelectElement).value) })}>
          {LEVELS.map(([value, label]) => (
            <option key={value} value={String(value)}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <input type="checkbox" checked={settings.showTechnical} onChange={(e) => onSettings({ ...settings, showTechnical: (e.target as HTMLInputElement).checked })} /> Show technical
      </label>
      <button type="button" onClick={onNew}>
        New conversation
      </button>
      <a href={exportUrl} download>
        Export
      </a>
    </div>
  );
}
