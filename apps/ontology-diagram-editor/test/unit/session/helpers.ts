import { readFileSync } from "node:fs";
import { serializeLayout } from "../../../src/codec/index.ts";
import { openSession, type SessionState } from "../../../src/session/index.ts";

export const measure = (text: string) => text.length * 7;
export const NS = "http://analytical.platform.acme.org#";
export const acme = readFileSync(new URL("../../fixtures/acme-v2.owl.ttl", import.meta.url), "utf8");

/** Opens at level 1, with `layoutText` as the level-1 layout file if given. */
export async function opened(text = acme, layoutText?: string): Promise<SessionState> {
  return openSession({ path: "acme-v2.owl.ttl", text, files: layoutText === undefined ? {} : { 1: layoutText } }, { measure });
}

/** Opens at level 1 from its own (auto-laid-out) level-1 file, so the session starts saved. */
export async function openedSaved(text = acme): Promise<SessionState> {
  const first = await opened(text);
  return opened(text, serializeLayout(first.levels[1]!.layout));
}
