// Live reload: reloads the page after a saved code change, but never before the decisions are saved.
import { pending, save, ui } from "./store.ts";

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
async function reload(): Promise<void> {
  if (ui.saved.startsWith("Not saved: the server")) save(); // the server was restarting
  while (pending()) await wait(50);
  if (ui.saved.startsWith("Not saved: the server")) { await wait(500); return reload(); }
  location.reload();
}

export function reloadOnChange(): void {
  const events = new EventSource("/api/live");
  let connected = false;
  events.onmessage = () => void reload();
  events.onopen = () => { if (connected) void reload(); connected = true; }; // connected again: the server has restarted
}
