// Chooses the model client. Normally the Claude API; for end-to-end tests only (NODE_ENV=test), the
// recordings in DOMAIN_EXPERT_REPLAY_DIR, replayed in file-name order, so no key or network is needed.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { AnthropicModelClient, parseRecording, ReplayModelClient, type Effort, type ModelClient, type Recording } from "../model/index.ts";

export interface ModelSettings {
  modelId: string;
  effort: Effort;
  fallbacks: boolean;
}

async function replayFrom(dir: string): Promise<ModelClient> {
  const names = (await readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  const recordings: Recording[] = await Promise.all(names.map(async (n) => parseRecording(await readFile(path.join(dir, n), "utf8"))));
  // The last recording's `loop` flag carries over, so a folder ending in a looping one never runs dry.
  const loop = recordings.at(-1)?.loop === true;
  return new ReplayModelClient({ description: `replay of ${names.join(", ")}`, loop, responses: recordings.flatMap((r) => r.responses) });
}

export async function modelFor(env: Readonly<Record<string, string | undefined>>, settings: ModelSettings, warn: (message: string) => void): Promise<ModelClient> {
  const dir = env.DOMAIN_EXPERT_REPLAY_DIR?.trim();
  if (dir && env.NODE_ENV === "test") return replayFrom(path.resolve(env.INIT_CWD || process.cwd(), dir));
  if (dir) warn("DOMAIN_EXPERT_REPLAY_DIR is ignored unless NODE_ENV=test");
  return new AnthropicModelClient({ model: settings.modelId, effort: settings.effort, fallbacks: settings.fallbacks, maxTokens: 64000 });
}
