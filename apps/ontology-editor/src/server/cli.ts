// Command line: `[<file.ttl>] [--root <dir>]` plus ONTOLOGY_EDITOR_PORT and
// ONTOLOGY_EDITOR_OPEN_BROWSER from the layered environment (plan 0001, ADR-0012).
import { statSync } from "node:fs";
import path from "node:path";

export const DEFAULT_PORT = 5178;

export type CliResult =
  | { ok: true; root: string; file?: string; port: number; openBrowser: boolean }
  | { ok: false; error: string };

type Env = Record<string, string | undefined>;

interface Args {
  file?: string;
  root?: string;
}

function splitArgs(argv: readonly string[]): Args | string {
  const args: Args = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--root") {
      const value = argv[++i];
      if (!value) return "--root needs a folder";
      args.root = value;
    } else if (arg.startsWith("-")) return `Unknown option ${arg}`;
    else if (args.file) return "Give at most one .ttl file";
    else args.file = arg;
  }
  return args;
}

function isFolder(dir: string): boolean {
  try {
    return statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function port(env: Env): number | string {
  const raw = env.ONTOLOGY_EDITOR_PORT?.trim();
  if (!raw) return DEFAULT_PORT;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= 65535 ? value : `ONTOLOGY_EDITOR_PORT must be a port number (0-65535), not "${raw}"`;
}

function openBrowser(env: Env): boolean | string {
  const raw = env.ONTOLOGY_EDITOR_OPEN_BROWSER?.trim().toLowerCase();
  if (!raw) return true;
  if (raw === "true" || raw === "false") return raw === "true";
  return `ONTOLOGY_EDITOR_OPEN_BROWSER must be true or false, not "${raw}"`;
}

export function parseCli(argv: readonly string[], env: Env, cwd: string): CliResult {
  const args = splitArgs(argv);
  if (typeof args === "string") return { ok: false, error: args };
  const startDir = env.INIT_CWD || cwd;
  const root = path.resolve(startDir, args.root ?? ".");
  if (!isFolder(root)) return { ok: false, error: `The start folder ${root} is not a folder` };
  const p = port(env);
  const open = openBrowser(env);
  if (typeof p === "string") return { ok: false, error: p };
  if (typeof open === "string") return { ok: false, error: open };
  if (!args.file) return { ok: true, root, port: p, openBrowser: open };
  const relative = path.relative(root, path.resolve(startDir, args.file));
  if (relative.startsWith("..") || path.isAbsolute(relative)) return { ok: false, error: `${args.file} must lie inside the start folder ${root}` };
  return { ok: true, root, file: relative.split(path.sep).join("/"), port: p, openBrowser: open };
}

/**
 * The design guide file (plan 0007): ONTOLOGY_EDITOR_GUIDE_FILE, relative to the folder the command
 * was started in, or the shipped guide when it is not set.
 */
export function guidePath(env: Env, cwd: string, shipped: string): string {
  const raw = env.ONTOLOGY_EDITOR_GUIDE_FILE?.trim();
  return raw ? path.resolve(env.INIT_CWD || cwd, raw) : shipped;
}

export function startUrl(base: string, file: string | undefined): string {
  return file ? `${base}#file=${encodeURIComponent(file)}` : base;
}
