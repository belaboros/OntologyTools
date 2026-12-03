// Runs golden items through a fresh session each, against a real, recording or replayed model client,
// and reports one line per item, the overall rate and the exit code (FR-19, AC-18).
import type { StreamEvent, UsageEvent } from "../api/index.ts";
import type { ModelClient } from "../model/index.ts";
import { loadSession } from "../session/index.ts";
import { chatSettings, type GoldenItem } from "./golden.ts";
import { scoreItem, type ItemRun, type Score } from "./score.ts";

export const PASS_RATE = 0.9;

export interface RunSettings {
  modelId: string;
  maxToolCalls: number;
  /** Price overrides for the cost estimate. */
  env: Readonly<Record<string, string | undefined>>;
}

export interface RunOptions {
  items: GoldenItem[];
  file: string;
  text: string;
  model: (item: GoldenItem) => ModelClient;
  settings: RunSettings;
  onResult?: (result: ItemResult) => void;
}

export interface ItemResult extends Score {
  id: string;
  toolCalls: number;
  usage?: UsageEvent;
}

async function runItem(item: GoldenItem, options: RunOptions): Promise<ItemResult> {
  const { settings } = options;
  const loaded = loadSession(options.file, options.text, { model: options.model(item), modelId: settings.modelId, maxToolCalls: settings.maxToolCalls, maxFileBytes: Number.MAX_SAFE_INTEGER, env: settings.env });
  if (!loaded.ok) return { id: item.id, pass: false, reasons: [`load: ${loaded.error}`], toolCalls: 0 };
  const run: ItemRun = {};
  let toolCalls = 0;
  let usage: UsageEvent | undefined;
  const emit = (e: StreamEvent) => {
    if (e.type === "answer") run.answer = e;
    else if (e.type === "error") run.error = `${e.kind}: ${e.message}`;
    else if (e.type === "tool_call") toolCalls += 1;
    else if (e.type === "usage") usage = e;
  };
  await loaded.session.chat({ message: item.input, ...chatSettings(item) }, emit);
  const result: ItemResult = { id: item.id, ...scoreItem(item, run), toolCalls };
  if (usage) result.usage = usage;
  return result;
}

export async function runGolden(options: RunOptions): Promise<ItemResult[]> {
  const results: ItemResult[] = [];
  for (const item of options.items) {
    const result = await runItem(item, options);
    options.onResult?.(result);
    results.push(result);
  }
  return results;
}

const money = (usd: number) => `$${usd.toFixed(4)}`;

export function resultLine(r: ItemResult): string {
  const cost = r.usage?.costUsd;
  const facts = `${r.toolCalls} tool calls, ${cost === null || cost === undefined ? "cost n/a" : money(cost)}`;
  return `${r.pass ? "PASS" : "FAIL"} ${r.id} (${facts})${r.reasons.length ? ` — ${r.reasons.join("; ")}` : ""}`;
}

export function report(results: ItemResult[], passRate = PASS_RATE): { lines: string[]; summary: string; exitCode: 0 | 1 } {
  const passed = results.filter((r) => r.pass).length;
  const rate = results.length ? passed / results.length : 0;
  const cost = results.reduce((sum, r) => sum + (r.usage?.costUsd ?? 0), 0);
  const summary = `${passed}/${results.length} passed (${(rate * 100).toFixed(1)} %), threshold ${passRate * 100} %, estimated cost ${money(cost)}`;
  return { lines: results.map(resultLine), summary, exitCode: rate >= passRate ? 0 : 1 };
}
