// The view settings kept in the browser's localStorage (spec 0009, FR-14). Each field is checked on its
// own: a missing or invalid one takes its default. Storage that is missing or throws (blocked, full) is
// treated as empty, so settings then live only for the page's lifetime. Nothing is sent to the server.

export type DetailLevel = 1 | 2 | 3;
export type TeacherLevel = 1 | 2 | 3;

export interface PanelSetting {
  width: number;
  folded: boolean;
}

export interface Settings {
  detailLevel: DetailLevel;
  teacherLevel: TeacherLevel;
  showTechnical: boolean;
  legendOpen: boolean;
  options: PanelSetting;
  element: PanelSetting;
}

export const SETTINGS_KEY = "domain-ai-expert.settings";

export const DEFAULT_SETTINGS: Settings = {
  detailLevel: 1,
  teacherLevel: 3,
  showTechnical: false,
  legendOpen: true,
  options: { width: 280, folded: false },
  element: { width: 420, folded: false },
};

type Raw = Record<string, unknown>;

const isRecord = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const level = <T extends 1 | 2 | 3>(v: unknown, fallback: T): T => (v === 1 || v === 2 || v === 3 ? (v as T) : fallback);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === "boolean" ? v : fallback);
const width = (v: unknown, fallback: number): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback);

function panel(v: unknown, fallback: PanelSetting): PanelSetting {
  const raw = isRecord(v) ? v : {};
  return { width: width(raw.width, fallback.width), folded: bool(raw.folded, fallback.folded) };
}

function read(storage: Pick<Storage, "getItem"> | undefined): Raw {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(SETTINGS_KEY) ?? "{}");
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function loadSettings(storage: Pick<Storage, "getItem"> | undefined): Settings {
  const raw = read(storage);
  const d = DEFAULT_SETTINGS;
  return {
    detailLevel: level(raw.detailLevel, d.detailLevel),
    teacherLevel: level(raw.teacherLevel, d.teacherLevel),
    showTechnical: bool(raw.showTechnical, d.showTechnical),
    legendOpen: bool(raw.legendOpen, d.legendOpen),
    options: panel(raw.options, d.options),
    element: panel(raw.element, d.element),
  };
}

export function saveSettings(storage: Pick<Storage, "setItem"> | undefined, settings: Settings): void {
  try {
    storage?.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Blocked or full: the settings still apply for this page's lifetime.
  }
}

/** The page's localStorage, or undefined where reading it throws (e.g. blocked by the browser). */
export function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
