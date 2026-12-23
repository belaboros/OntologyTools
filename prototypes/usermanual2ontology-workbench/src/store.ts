// The state of the page: what the server knows, what the person decided, and where they are looking.
import { build, isLive, linesOf, optionOf, type Model } from "./turtle.ts";
import { finderOf, hitsOf, stillThere, type Hit, type Selection } from "./select.ts";
import type { Decisions, Item, Manual, Proposal, Run } from "./types.ts";

export type Role = "editor" | "reviewer";
export const ui = { sel: null as Selection | null, hit: 0, pic: "", user: "", roles: [] as Role[], cur: "", man: 1, show: "this" as "this" | "concepts" | "rules", maxLevel: 1, editing: false, rejecting: false, error: "", saved: "", part: "" };
export const data: { live?: boolean; manuals: Manual[]; run: Run | null; decisions: Decisions | null } = { manuals: [], run: null, decisions: null };
const history: string[] = [];

export const D = (): Decisions => data.decisions!;
export const all = (): Proposal[] => [...(data.run?.proposals ?? []), ...(data.decisions?.added ?? [])];
export const itemOf = (p: Proposal): Item => D().items[p.key];
export const current = (): Proposal => all().find((p) => p.key === ui.cur) ?? all()[0];
export const model = (): Model => build(all(), D().items);
/** What the person selected in the picture or in a manual. Without it, the whole current proposal is yellow. */
export const selection = (): Selection | null => stillThere(ui.sel, model(), D().items);
/** The statement the picture is about. A click in the picture must not replace the picture. */
export const pictured = (): Proposal => (selection() && all().find((p) => p.key === ui.pic && itemOf(p).st !== "GONE")) || current();
export const finder = () => finderOf(model(), D().items);
export function hits(find = finder()): Hit[] {
  const s = selection();
  return s ? hitsOf(s, model(), find, { manuals: data.manuals, excludable: data.run?.excludable ?? [], decisions: D() }) : [];
}
export const isOpen = (p: Proposal): boolean => ["EXTRACTED", "DRAFT"].includes(itemOf(p).st);
export const visible = (): Proposal[] => all().filter((p) => itemOf(p).st !== "GONE");
/** One person can be the ontology editor, the ontology reviewer, or both. */
export const is = (role: Role): boolean => ui.roles.includes(role);
/** The right text for the roles of this person. */
export const forRoles = (editor: string, reviewer: string, both: string): string => (!is("reviewer") ? editor : is("editor") ? both : reviewer);
export const waiting = (p: Proposal): boolean => (is("editor") && isOpen(p)) || (is("reviewer") && itemOf(p).st === "PROPOSED");
export const say = (p: Proposal): string => itemOf(p).say ?? optionOf(p, D().items)?.statement ?? "";
export const openParts = () => (data.run?.excludable ?? []).filter((e) => !D().excluded[e.from]);
export const canUndo = (): boolean => history.length > 0;

export async function load(): Promise<void> {
  while (pending()) await new Promise((r) => setTimeout(r, 50)); // never read over a change that is still being saved
  Object.assign(data, await (await fetch("/api/all")).json());
}

let timer: number | undefined;
let busy = false;
export const pending = (): boolean => timer !== undefined || busy;
async function send(): Promise<void> {
  timer = undefined; busy = true;
  try {
    const answer = await (await fetch("/api/decisions", { method: "POST", body: JSON.stringify(data.decisions) })).json() as { valid?: boolean; error?: string };
    ui.saved = answer.valid ? "Saved, valid Turtle" : `Not saved: ${answer.error}`;
  } catch { ui.saved = "Not saved: the server does not answer"; }
  busy = false;
  const el = document.getElementById("saved");
  if (el) el.textContent = ui.saved;
}
export function save(): void { clearTimeout(timer); timer = window.setTimeout(send, 250); }

let isOneStep = false;
/** Several changes that one "Undo" takes back. */
export function together(changes: () => void): void { remember(); isOneStep = true; try { changes(); } finally { isOneStep = false; } }
export function remember(): void { if (isOneStep) return; history.push(JSON.stringify(D())); if (history.length > 100) history.shift(); }
/** Opening a field also remembers the state, so states without a difference are skipped. */
export function undo(): void {
  const now = JSON.stringify(D());
  let last = history.pop();
  while (last === now) last = history.pop();
  if (last) { data.decisions = JSON.parse(last) as Decisions; save(); }
}
export function forget(): void { history.length = 0; }

/** Changes one element. An approved one keeps its lines, so the file view can show what changes. */
export function change(p: Proposal, to: Partial<Item>): void {
  remember();
  const item = itemOf(p);
  if (item.st === "APPROVED" && !item.approvedAs) Object.assign(item, { approvedItem: structuredClone(item), approvedAs: linesOf(p, D().items, model()) });
  Object.assign(item, to, { by: ui.user });
  if (item.st === "APPROVED") { delete item.approvedAs; delete item.approvedItem; delete item.rejected; }
  save();
}

/** A rejected new element leaves the ontology. A rejected change leaves the approved version as it was. */
export function reject(p: Proposal, why: string): void {
  const { approvedItem } = itemOf(p);
  if (!approvedItem) { change(p, { st: "REJECTED", rejected: why }); return; }
  remember();
  D().items[p.key] = { ...approvedItem, rejected: why };
  save();
}

/** "Dogs are pets, except service dogs." An approved connection goes back to the reviewer. */
export function addException(p: Proposal, link: number, term: string): void {
  const item = itemOf(p), except = { ...item.except, [link]: [...(item.except?.[link] ?? []), term] };
  change(p, { except, ...(item.st === "APPROVED" ? { st: "PROPOSED" as const } : {}) });
}

export function counts(): Record<string, number> {
  const c: Record<string, number> = {};
  for (const p of all()) c[itemOf(p).st] = (c[itemOf(p).st] ?? 0) + 1;
  c.todo = all().filter((p) => isLive(itemOf(p)) && !isOpen(p) && optionOf(p, D().items)?.manualTodo).length;
  return c;
}
