// The options panel (spec 0009, FR-11): file summary, choose another file, new conversation, export,
// teacher level, show technical, detail level and the legend, top to bottom.
import type { SessionSummary } from "../../api/index.ts";
import type { DetailLevel, Settings, TeacherLevel } from "../settings.ts";
import { Legend } from "./Legend.tsx";

const TEACHER_LEVELS = [
  [1, "1 · beginner"],
  [2, "2 · intermediate"],
  [3, "3 · expert"],
] as const;

const DETAIL_LEVELS = [
  [1, "1 · marker"],
  [2, "2 · triple"],
  [3, "3 · full, with chain"],
] as const;

interface Props {
  summary: SessionSummary;
  settings: Settings;
  onSettings: (change: Partial<Settings>) => void;
  onDetail: (level: DetailLevel) => void;
  onChangeFile: () => void;
  onNew: () => void;
  exportUrl: string;
}

const selected = (e: Event) => Number((e.target as HTMLSelectElement).value);

function FileSummary({ summary }: { summary: SessionSummary }) {
  return (
    <section class="file-summary" aria-label="File">
      <strong>{summary.file}</strong>
      <p>
        {summary.statedTriples} stated, {summary.inferredTriples} inferred triples, {summary.elements} elements
      </p>
      {summary.ignoredImports.length > 0 && <p class="note">Imports not followed: {summary.ignoredImports.join(", ")}</p>}
    </section>
  );
}

export function OptionsPanel({ summary, settings, onSettings, onDetail, onChangeFile, onNew, exportUrl }: Props) {
  return (
    <aside class="options" aria-label="Options">
      <FileSummary summary={summary} />
      <button type="button" onClick={onChangeFile}>
        Choose another file
      </button>
      <button type="button" onClick={onNew}>
        New conversation
      </button>
      <a class="button" href={exportUrl} download>
        Export
      </a>
      <label>
        Teacher level
        <select value={String(settings.teacherLevel)} onChange={(e) => onSettings({ teacherLevel: selected(e) as TeacherLevel })}>
          {TEACHER_LEVELS.map(([value, label]) => (
            <option key={value} value={String(value)}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label class="check">
        <input type="checkbox" checked={settings.showTechnical} onChange={(e) => onSettings({ showTechnical: (e.target as HTMLInputElement).checked })} /> Show technical
      </label>
      <label>
        Detail level
        <select value={String(settings.detailLevel)} onChange={(e) => onDetail(selected(e) as DetailLevel)}>
          {DETAIL_LEVELS.map(([value, label]) => (
            <option key={value} value={String(value)}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Legend open={settings.legendOpen} onToggle={(legendOpen) => onSettings({ legendOpen })} />
    </aside>
  );
}
