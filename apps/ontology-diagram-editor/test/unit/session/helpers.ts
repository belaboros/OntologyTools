import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serializeLayout } from "../../../src/codec/index.ts";
import { openSession, type SessionState } from "../../../src/session/index.ts";
import { ORTHOGONAL } from "../../support/guide.ts";

export const measure = (text: string) => text.length * 7;
export const NS = "http://analytical.platform.acme.org#";
export const acme = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/acme-v2.owl.ttl"), "utf8");

/** Opens at level 1, with `layoutText` as the level-1 layout file if given. */
export async function opened(text = acme, layoutText?: string): Promise<SessionState> {
  return openSession({ path: "acme-v2.owl.ttl", text, files: layoutText === undefined ? {} : { 1: layoutText } }, { guide: ORTHOGONAL, measure });
}

/** Opens at level 1 from its own (auto-laid-out) level-1 file, so the session starts saved. */
export async function openedSaved(text = acme): Promise<SessionState> {
  const first = await opened(text);
  return opened(text, serializeLayout(first.levels[1]!.layout));
}
