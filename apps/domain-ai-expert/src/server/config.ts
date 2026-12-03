// Command line `[<file.ttl>] [--root <dir>]` and the layered environment (plan 0008, ADR-0012). The start
// folder defaults to SHARED_DATA_DIR resolved against the repo root. ANTHROPIC_API_KEY is not read here:
// only the SDK constructor reads it.
import { statSync } from "node:fs";
import path from "node:path";
import type { Effort } from "../model/index.ts";

export const DEFAULT_PORT = 5179;
const EFFORTS: readonly Effort[] = ["low", "medium", "high", "xhigh", "max"];

export interface ServerConfig {
  root: string;
  file?: string;
  port: number;
  openBrowser: boolean;
  maxToolCalls: number;
  maxFileBytes: number;
  effort: Effort;
  fallbacks: boolean;
  modelId: string;
  /** The price overrides, passed on to the cost estimate. */
  priceEnv: Record<string, string | undefined>;
}

export type ConfigResult = { ok: true; config: ServerConfig } | { ok: false; error: string };
type Env = Readonly<Record<string, string | undefined>>;

function splitArgs(argv: readonly string[]): { file?: string; root?: string } | string {
  const args: { file?: string; root?: string } = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--root") {
      const value = argv[++i];
      if (!value) return "--root needs a folder";
      args.root = value;
    } else if (arg.startsWith("-")) return `unknown option ${arg}`;
    else if (args.file) return "give at most one .ttl file";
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

function integer(env: Env, key: string, fallback: number, min: number, max: number): number | string {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isInteger(value) && value >= min && value <= max ? value : `${key} must be a whole number from ${min} to ${max}, not "${raw}"`;
}

function choice<T extends string>(env: Env, key: string, fallback: T, allowed: readonly T[]): T | string {
  const raw = env[key]?.trim().toLowerCase();
  if (!raw) return fallback;
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : `${key} must be one of ${allowed.join(", ")}, not "${raw}"`;
}

function settings(env: Env): Omit<ServerConfig, "root" | "file"> | string {
  const values = {
    port: integer(env, "DOMAIN_EXPERT_PORT", DEFAULT_PORT, 0, 65535),
    open: choice(env, "DOMAIN_EXPERT_OPEN_BROWSER", "true", ["true", "false"]),
    maxToolCalls: integer(env, "DOMAIN_EXPERT_MAX_TOOL_CALLS", 10, 1, 100),
    maxFileBytes: integer(env, "DOMAIN_EXPERT_MAX_FILE_BYTES", 2_000_000, 1, 1_000_000_000),
    effort: choice<Effort>(env, "DOMAIN_EXPERT_EFFORT", "medium", EFFORTS),
    fallbacks: choice(env, "DOMAIN_EXPERT_FALLBACKS", "default", ["default", "off"]),
  };
  const problem = Object.values(values).find((v) => typeof v === "string" && v.includes(" must "));
  if (typeof problem === "string") return problem;
  return {
    port: values.port as number,
    openBrowser: values.open === "true",
    maxToolCalls: values.maxToolCalls as number,
    maxFileBytes: values.maxFileBytes as number,
    effort: values.effort as Effort,
    fallbacks: values.fallbacks === "default",
    modelId: env.CLAUDE_MODEL?.trim() || "claude-opus-5-5",
    priceEnv: { DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_INPUT_PER_MTOK, DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK: env.DOMAIN_EXPERT_PRICE_OUTPUT_PER_MTOK },
  };
}

function startFolder(args: { root?: string }, env: Env, startDir: string, repoRoot: string): string {
  return args.root ? path.resolve(startDir, args.root) : path.resolve(env.REPO_ROOT || repoRoot, env.SHARED_DATA_DIR || "data");
}

/** The file relative to the root, or undefined when it lies outside. */
function insideRoot(root: string, startDir: string, file: string): string | undefined {
  const relative = path.relative(root, path.resolve(startDir, file));
  return relative.startsWith("..") || path.isAbsolute(relative) ? undefined : relative.split(path.sep).join("/");
}

export function parseConfig(argv: readonly string[], env: Env, cwd: string, repoRoot: string): ConfigResult {
  const args = splitArgs(argv);
  if (typeof args === "string") return { ok: false, error: args };
  const startDir = env.INIT_CWD || cwd;
  const root = startFolder(args, env, startDir, repoRoot);
  if (!isFolder(root)) return { ok: false, error: `the start folder ${root} is not a folder` };
  const rest = settings(env);
  if (typeof rest === "string") return { ok: false, error: rest };
  if (!args.file) return { ok: true, config: { root, ...rest } };
  const file = insideRoot(root, startDir, args.file);
  if (!file) return { ok: false, error: `${args.file} must lie inside the start folder ${root}` };
  return { ok: true, config: { root, file, ...rest } };
}
