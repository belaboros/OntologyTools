// Events and screen updates of the prototype.
import { addHtml, readAdded, wordInfo } from "./add.ts";
import { deleteTerm, isEmptied, mergeHtml, mergeTerm, removeHtml } from "./merge.ts";
import { editHtml, openTerms, saveEdit, settle, type Target } from "./edit.ts";
import { knownLevel, relationInfo, valueOf } from "./forms.ts";
import { draw } from "./graph.ts";
import { reloadOnChange } from "./live.ts";
import { D, addException, all, canUndo, change, current, data, forRoles, forget, hits, is, itemOf, load, model, openParts, pending, pictured, reject, remember, save, say, selection, ui, undo, visible, waiting, type Role } from "./store.ts";
import { draftAgain, moveHtml, moveNote, removeLink, saveMove } from "./move.ts";
import { setupPanes } from "./panes.ts";
import { edgeOf, speaksOf, type Selection } from "./select.ts";
import { problemsOf, statementLevel } from "./turtle.ts";
import type { Proposal } from "./types.ts";
import { LAYOUT, countsHtml, fileHtml, highlight, infoHtml, listHtml, loginHtml, manualHtml, pictureBar, progressHtml, startHtml } from "./view.ts";

const $ = <T extends HTMLElement>(s: string, root: ParentNode = document): T | null => root.querySelector<T>(s);
const need = <T extends HTMLElement>(s: string): T => $<T>(s)!;
let shown = "", lastCur = "", lastHit = "", isStill = false, lastMan = 0, readError = "";

function center(box: HTMLElement | null, el: HTMLElement | null): void {
  if (box && el) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - Math.min(90, box.clientHeight * 0.25);
}
let toastTimer: number | undefined;
function toast(text: string): void {
  const el = need("#toast");
  el.textContent = text; el.style.display = "block";
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { el.style.display = "none"; }, 2600);
}

type Slot = "manual" | "list" | "graph" | "file";
function paintManual(el: HTMLElement): void {
  const top = $("[data-doc]", el)?.scrollTop ?? 0;
  el.innerHTML = manualHtml();
  const doc = $("[data-doc]", el)!;
  highlight(doc);
  doc.scrollTop = top;
  const hit = selection() ? `${JSON.stringify(ui.sel)}#${ui.hit}` : "", isNew = hit !== lastHit;
  lastHit = hit;
  if (ui.part) center(doc, $(".ex.on", doc));
  else if (hit) { if (isNew && !isStill) showHit(doc); }
  else if (lastCur !== ui.cur || lastMan !== ui.man) { if (!$("mark.cur", doc)) doc.scrollTop = 0; center(doc, $("mark.cur", doc)); }
}
/** Scrolls to the passage. It may be in a part that is folded. */
function showHit(doc: HTMLElement): void {
  const mark = $("mark.now", doc), fold = mark?.closest("details");
  if (fold) fold.open = true;
  center(doc, mark);
}
function paintList(el: HTMLElement): void {
  const top = el.scrollTop;
  el.innerHTML = listHtml();
  el.scrollTop = top;
  if (lastCur !== ui.cur) center(el, $("[data-open]", el));
}
function paintFile(el: HTMLElement): void {
  el.innerHTML = fileHtml();
  center($("[data-ttl]", el), $(".c", el));
}
const PAINT: Record<Slot, (el: HTMLElement) => void> = {
  manual: paintManual, list: paintList, file: paintFile,
  graph: (el) => { draw(el, all(), D().items, model(), { cur: pictured(), sel: selection(), show: ui.show, maxLevel: ui.maxLevel }).catch((e: Error) => { el.textContent = `The picture could not be drawn: ${e.message}`; }); },
};

function frame(on: boolean): void { need("#top").hidden = !on; need("#bar").hidden = !on || !data.run; }
function plainPage(html: string): void { shown = ""; const m = need("#main"); m.className = ""; m.innerHTML = html; }

function paint(only?: Slot[]): void {
  if (!ui.user) { frame(false); plainPage(loginHtml(localStorage.getItem("um2o-name") ?? "")); return; }
  frame(true);
  need("#who").textContent = `${ui.user}, ${forRoles("ontology editor", "ontology reviewer", "ontology editor and reviewer")}`;
  need("#mb").className = is("editor") ? "on" : ""; need("#mr").className = is("reviewer") ? "on" : "";
  need("#add").hidden = !is("editor") || !data.run;
  if (!data.run || !data.decisions) { plainPage(startHtml(readError)); return; }
  const layout = LAYOUT[D().way];
  if (shown !== D().way) { const m = need("#main"); m.className = layout.cls; m.innerHTML = layout.html(); need('[data-s="graph"]').insertAdjacentHTML("beforebegin", `<div id="picbar" aria-live="polite"></div>`); shown = D().way; lastCur = ""; setupPanes(m, () => { if ($("[data-s] svg")) paint(["graph"]); }); }
  need("#picbar").innerHTML = pictureBar();
  for (const el of document.querySelectorAll<HTMLElement>("[data-s]")) { const slot = el.dataset.s as Slot; if (!only || only.includes(slot)) PAINT[slot](el); }
  lastCur = ui.cur; lastMan = ui.man;
  need("#counts").innerHTML = countsHtml();
  need<HTMLButtonElement>("#undo").disabled = !canUndo();
  need<HTMLSelectElement>("#show").value = ui.show;
  for (const b of document.querySelectorAll<HTMLElement>(".lv [data-lv]")) b.setAttribute("aria-pressed", String(ui.show !== "this" && Number(b.dataset.lv) === ui.maxLevel));
  need("#saved").textContent = ui.saved;
}

function go(p: Proposal | undefined): void {
  if (p) { ui.cur = p.key; ui.sel = null; if (p.quotes.length) ui.man = Number(p.quotes[0].block.split(".")[0]); }
  Object.assign(ui, { editing: false, rejecting: false, error: "", part: "" });
  paint();
}
/** Selects one element everywhere. `at` is the passage the person clicked, which then stays where it is. */
function select(sel: Selection, opens: Proposal, pic: Proposal, at?: { block: string; from: number }): void {
  Object.assign(ui, { sel, cur: opens.key, pic: pic.key, hit: 0, editing: false, rejecting: false, error: "", part: "" });
  const found = hits(), clicked = at ? found.findIndex((h) => h.block === at.block && h.from <= at.from && at.from < h.to) : -1;
  ui.hit = Math.max(clicked >= 0 ? clicked : found.findIndex((h) => h.strong), 0);
  isStill = clicked >= 0;
  if (found.length) ui.man = Number(found[ui.hit].block.split(".")[0]);
  paint(); isStill = false;
}
function step(by: number): void {
  const found = hits();
  ui.hit = (ui.hit + by + found.length) % found.length;
  ui.man = Number(found[ui.hit].block.split(".")[0]);
  ui.part = "";
  paint(["manual"]);
  $(`[data-hit="${by}"]`)?.focus();
}
/** A word in a manual. The statement of its passage opens, if that statement is about the element. */
function selectWord(el: HTMLElement, clicked: Element): void {
  const ids = el.dataset.w!.split(" "), [block, from] = el.dataset.at!.split(":");
  const passages = [...new Set([current().key, clicked.closest<HTMLElement>("mark[data-p]")?.dataset.p])].map((k) => all().find((p) => p.key === k)).filter((p) => p?.quotes.some((q) => q.block === block));
  const about = (id: string): Proposal | undefined => passages.find((p) => p && itemOf(p).st !== "GONE" && speaksOf(p, { kind: "term", id }, D().items));
  const id = ids.find(about) ?? ids[0], opens = about(id) ?? model().owner.get(id)!.proposal;
  select({ kind: "term", id }, opens, opens, { block, from: Number(from) });
}
function selectTerm(id: string, pic?: Proposal): void {
  const { proposal } = model().owner.get(id)!;
  select({ kind: "term", id }, proposal, pic ?? proposal);
}
function next(): void {
  const list = all(), at = list.findIndex((p) => p.key === ui.cur);
  const open = [...list.slice(at + 1), ...list.slice(0, at)].filter((p) => itemOf(p).st !== "GONE" && waiting(p));
  // Who works level by level stays in the level that the picture shows.
  const m = model(), found = open.find((p) => ui.show === "this" || statementLevel(p, m, D().items) <= ui.maxLevel);
  if (found) { go(found); return; }
  go(itemOf(current()).st === "GONE" ? visible()[0] : current());
  if (open.length) { toast(`Nothing else waits for you up to level ${ui.maxLevel}. Choose the next level in the picture.`); return; }
  if (!waiting(current())) toast(forRoles("Nothing left to decide. The ontology reviewer can start.", "Nothing left to review.", "Nothing waits for you any more."));
}
function fail(text: string, focus?: string): void { ui.error = text; paint(["list"]); const f = focus && $(focus); if (f) f.focus(); else center($('[data-s="list"]'), $(".card .err")); }

async function read(part?: string): Promise<void> {
  readError = "";
  while (pending()) await new Promise((r) => setTimeout(r, 100));
  const answer = await (await fetch("/api/read", { method: "POST", body: JSON.stringify({ part }) })).json() as { error?: string };
  if (answer.error) { toast(answer.error); return; }
  await follow();
}
async function follow(): Promise<void> {
  for (;;) {
    const p = await (await fetch("/api/progress")).json() as { running: boolean; seconds: number; chars: number; error: string };
    if (!p.running) { readError = p.error; break; }
    plainPage(progressHtml(p.seconds, p.chars));
    await new Promise((r) => setTimeout(r, 1000));
  }
  await load(); forget();
  if (readError && data.run) toast(readError);
  go(data.run ? all().find((p) => waiting(p)) ?? all()[0] : undefined);
}

function propose(p: Proposal): void {
  const item = itemOf(p);
  if (item.option < 0) return fail("Please choose an answer first. Claude does not decide a contradiction.");
  if (!say(p).trim()) return fail("The statement is empty.");
  if (p.kind === "contradiction" && !item.reason?.trim()) return fail("Please write one sentence about why. The reviewer needs it for a contradiction.", "#reason");
  change(p, { st: "PROPOSED" });
  // Who also reviews can go on with the same statement.
  if (is("reviewer")) { ui.editing = false; ui.error = ""; paint(); toast("Proposed. You can approve or reject it now."); return; }
  toast("Proposed"); next();
}
function drop(p: Proposal): void {
  const item = itemOf(p);
  if (item.approvedItem) { undoDraft(p); return; }
  change(p, { st: "GONE" }); toast(item.option >= 0 ? "Left out of the ontology" : "Left out"); next();
}
/** Discarding a changed element brings back the approved version. */
function undoDraft(p: Proposal): void {
  remember();
  D().items[p.key] = itemOf(p).approvedItem!;
  save(); toast("Your change was discarded"); next();
}

function rejectNow(p: Proposal): void {
  const why = $<HTMLInputElement>("[name=why]:checked")?.value, note = need<HTMLTextAreaElement>("#note").value.trim();
  if (!why) { fail("Please choose a reason."); need<HTMLTextAreaElement>("#note").value = note; return; }
  const isChange = !!itemOf(p).approvedItem;
  reject(p, `${why}.${note ? ` ${note}` : ""}`); toast(isChange ? "Change rejected, the approved version stays" : "Rejected"); next();
}
const ACT: Record<string, (p: Proposal) => void> = {
  propose, drop, rejectnow: rejectNow, next: () => next(),
  edit: () => { ui.editing = !ui.editing; paint(["list", "graph"]); $("#say")?.focus(); },
  back: (p) => { change(p, { st: "DRAFT" }); ui.editing = p.options.length === 1; paint(); toast("Changed to DRAFT"); },
  approve: (p) => {
    const open = openTerms(p, model())[0];
    if (open) { fail(`Please choose first whether “${open.label}” is a concept or an instance.`); return; }
    if (isEmptied(p)) { change(p, { st: "GONE" }); toast("Approved. It has left the ontology."); next(); return; }
    change(p, { st: "APPROVED" }); toast("Approved"); next();
  },
  reject: () => { ui.rejecting = true; paint(["list"]); center($('[data-s="list"]'), $("#why")); },
  cancel: () => { ui.rejecting = false; ui.error = ""; paint(["list"]); },
  deprecate: (p) => { change(p, { st: "DEPRECATED" }); paint(); toast("Marked as deprecated"); },
  retire: (p) => { change(p, { st: "RETIRED" }); paint(); toast("Retired"); },
};

function nextPart(): void {
  const parts = openParts(), at = parts.findIndex((e) => e.from === ui.part);
  const part = parts[at + 1] ?? parts[0];
  ui.part = part.from; ui.man = Number(part.from.split(".")[0]);
  paint(["manual"]);
}
const dialog = (html: string): void => { const d = need<HTMLDialogElement>("#dlg"); d.innerHTML = html; if (!d.open) d.showModal(); };
const DO: Record<string, () => void> = {
  add: () => dialog(addHtml()), info: () => { if (data.run) dialog(infoHtml()); }, close: () => need<HTMLDialogElement>("#dlg").close(),
  logout: () => { ui.user = ""; sessionStorage.removeItem("um2o"); forget(); paint(); },
  undo: () => { undo(); ui.error = ""; ui.editing = false; ui.rejecting = false; if (!all().some((p) => p.key === ui.cur)) ui.cur = all()[0].key; paint(); },
  edit: editSelected, delete: remove,
  remove: () => { if (pickedTerm()) dialog(removeHtml(taken)); }, merge: () => { if (pickedTerm()) dialog(mergeHtml(taken)); },
  unselect: () => { ui.sel = null; paint(); },
  read: () => { void read(); }, part: nextPart,
  reread: () => dialog(`<h2>Start again?</h2><p>Claude reads all manuals again. All decisions of this run are lost, and the request costs about the same as the last one.</p><div class="acts"><button class="b p" data-do="rereadnow">Start again</button><button class="b" data-do="close">Cancel</button></div>`),
  rereadnow: () => { need<HTMLDialogElement>("#dlg").close(); void read(); },
};

function setPart(from: string, to: string): void {
  if (to === "READ") { void read(from); return; }
  remember();
  if (to === "ASK") delete D().excluded[from]; else D().excluded[from] = to as "OUT" | "KEEP";
  ui.part = from; save(); paint(["manual"]);
}
/** Back to the list after a relation has left its statement. */
function afterRemoval(text: string): void {
  ui.error = "";
  if (itemOf(current()).st === "GONE") next(); else paint();
  toast(text);
}
function toggleLink(p: Proposal, i: number): void {
  const off = itemOf(p).off ?? [];
  if (!off.includes(i)) { removeLink(p, i); afterRemoval("Removed. You can undo it."); return; }
  change(p, { off: off.filter((x) => x !== i), ...draftAgain(p) }); paint();
}
let moving = 0;
function openMove(i: number): void { moving = i; dialog(moveHtml(current(), i)); showMoveNote(); }
const showMoveNote = (): void => { need("#mstate").textContent = moveNote(valueOf("mto")); };
function saveMoved(): void {
  const where = need<HTMLSelectElement>("#mto").selectedOptions[0]?.text, wrong = saveMove(current(), moving);
  if (wrong) { need("#aerr").textContent = wrong; return; }
  need<HTMLDialogElement>("#dlg").close(); afterRemoval(`Moved to the description of “${where}”. You can undo it.`);
}

function fix(i: number): void {
  const x = problemsOf(current(), D().items, model())[i]?.exception;
  if (!x) return;
  addException(x.said.proposal, x.said.link.at, x.term); paint(); toast("Added as an exception");
}

/** "term:Pet" or "link:0": what the button in the card changes. */
function editPiece(what: string): void {
  const [kind, id] = what.split(":");
  if (kind === "term") edit({ kind, id });
  else edit({ kind: kind as "link" | "word" | "property", key: current().key, at: Number(id) });
}
/** What a click does, by the data attribute of the button. A box or an arrow also names its statement, so "p" comes later. */
const PRESS: Record<string, (value: string, el: HTMLElement) => void> = {
  do: (v) => DO[v](),
  act: (v) => ACT[v](current()),
  node: (v) => selectTerm(v, pictured()),
  edge: (v, el) => select(edgeOf(v), all().find((p) => p.key === el.dataset.p)!, pictured()),
  edit: editPiece,
  relation: (v) => edit({ kind: "relation", id: v }),
  move: (v) => openMove(Number(v)),
  main: (_, el) => makeMain(el),
  settle: (v, el) => choose(el.dataset.id!, v as "class" | "individual"),
  hit: (v) => step(Number(v)),
  meaning: (v) => selectTerm(v),
  p: (v) => go(all().find((p) => p.key === v)),
  man: (v) => { ui.man = Number(v); ui.part = ""; paint(["manual"]); },
  lv: (v) => { ui.maxLevel = Number(v); if (ui.show === "this") ui.show = "concepts"; paint(["graph"]); },
  part: (v, el) => setPart(el.closest<HTMLElement>("[data-ex]")!.dataset.ex!, v),
  fix: (v) => fix(Number(v)),
  link: (v) => toggleLink(current(), Number(v)),
};
let isAfterPropose = false;
function onClick(e: MouseEvent): void {
  // "Propose" changes what is under the pointer, so a double-click must not decide anything else.
  if (e.detail > 1 && isAfterPropose) return;
  isAfterPropose = !!(e.target as Element).closest('[data-act="propose"]');
  const word = (e.target as Element).closest<HTMLElement>("[data-w]");
  if (word) { selectWord(word, e.target as Element); return; }
  const t = (e.target as Element).closest<HTMLElement>(Object.keys(PRESS).map((k) => `[data-${k}]`).join());
  const kind = t && Object.keys(PRESS).find((k) => t.dataset[k] !== undefined);
  if (kind) PRESS[kind](t.dataset[kind]!, t);
}

function onChange(e: Event): void {
  const t = e.target as HTMLInputElement;
  if (t.dataset.option) { change(current(), { option: Number(t.dataset.option), edited: undefined, say: undefined, off: [], except: {} }); ui.error = ""; ui.editing = false; paint(); $(`[data-option="${t.dataset.option}"]`)?.focus(); }
  if (t.name === "what") { for (const g of document.querySelectorAll<HTMLElement>("[data-group]")) g.hidden = g.dataset.group !== t.value; need("#aerr").textContent = ""; }
  if (t.id === "mto") showMoveNote();
  if (t.id === "show") { ui.show = t.value as typeof ui.show; paint(["graph"]); }
}

function login(): void {
  const who = need<HTMLInputElement>("#uname").value.trim(), roles = [...document.querySelectorAll<HTMLInputElement>("[name=role]:checked")].map((x) => x.value as Role);
  if (!who || !roles.length) { need("#lerr").textContent = who ? "Please choose at least one role." : "Please enter your name."; return; }
  Object.assign(ui, { user: who, roles });
  localStorage.setItem("um2o-name", who); sessionStorage.setItem("um2o", JSON.stringify({ who, roles }));
  void follow();
}
/** A new arrow of a relation that exists already starts with its level. */
function showRelation(typed: string): void {
  need("#crelinfo").textContent = relationInfo(typed);
  const field = $<HTMLSelectElement>("#lconnection"), level = knownLevel(typed);
  if (field && level) field.value = String(level);
}
let target: Target | null = null;
function edit(t: Target): void { target = t; dialog(editHtml(t)); need("#dlg").scrollTop = 0; }
/** The element that the person selected, or one that a button names. */
function editSelected(): void {
  const s = selection();
  if (s?.kind === "term") edit({ kind: "term", id: s.id });
  else if (s?.link === "relation") edit({ kind: "relation", id: s.prop });
}
function saveChange(): void {
  const wrong = saveEdit(target!);
  if (wrong) { need("#aerr").textContent = wrong; return; }
  need<HTMLDialogElement>("#dlg").close(); paint(); toast("Saved. You can undo it.");
}
/** The element to take out: the one in the open window, else the selected one. */
let taken = "";
function pickedTerm(): boolean {
  const s = selection(), isInWindow = !!$("#editform") && target?.kind === "term";
  if (isInWindow) taken = (target as { id: string }).id;
  else if (!need<HTMLDialogElement>("#dlg").open) taken = s?.kind === "term" ? s.id : "";
  return model().owner.has(taken);
}
function remove(): void {
  const label = model().owner.get(taken)!.term.label;
  deleteTerm(taken); need<HTMLDialogElement>("#dlg").close(); ui.sel = null;
  if (itemOf(current()).st === "GONE") next(); else paint();
  toast(`Removed “${label}”. Please check the sentence of its statement.`);
}
function merge(): void {
  const to = need<HTMLSelectElement>("#synof").value, label = model().owner.get(taken)!.term.label;
  if (!to) { need("#aerr").textContent = "Please choose what it is another word for."; return; }
  mergeTerm(taken, to); need<HTMLDialogElement>("#dlg").close(); selectTerm(to);
  toast(`“${label}” is now another word for “${model().owner.get(to)!.term.label}”. You can undo it.`);
}
/** Swaps the main word with one of the other words in the form. */
function makeMain(button: HTMLElement): void {
  const main = need<HTMLInputElement>("#ename"), words = need<HTMLTextAreaElement>("#ewords"), next = button.dataset.main!, before = main.value.trim();
  words.value = [before, ...words.value.split("\n").filter((w) => w.trim() && w.trim() !== next && w.trim() !== before)].join("\n");
  main.value = next; button.dataset.main = before; button.textContent = before;
}
function choose(id: string, type: "class" | "individual"): void {
  const wrong = settle(current(), id, type);
  if (wrong) fail(wrong); else { ui.error = ""; paint(); toast(type === "class" ? "It is a concept" : "It is an instance"); }
}
function add(): void {
  const added = readAdded();
  if (typeof added === "string") { need("#aerr").textContent = added; return; }
  remember();
  D().added.push(added);
  D().items[added.key] = { st: "DRAFT", level: added.level, option: 0, by: ui.user };
  save(); need<HTMLDialogElement>("#dlg").close(); go(all().at(-1)); toast("Added as DRAFT");
}

document.addEventListener("click", onClick);
document.addEventListener("change", onChange);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ui.sel && !need<HTMLDialogElement>("#dlg").open) DO.unselect(); });
document.addEventListener("submit", (e) => { e.preventDefault(); ({ login, addform: add, editform: saveChange, moveform: saveMoved, mergeform: merge })[(e.target as HTMLElement).id as "login"]?.(); });
document.addEventListener("focusin", (e) => { if (/^(say|reason)$/.test((e.target as HTMLElement).id)) remember(); });
document.addEventListener("input", (e) => {
  const t = e.target as HTMLTextAreaElement;
  if (t.id === "say") { itemOf(current()).say = t.value; save(); paint(["file"]); }
  if (t.closest("#dlg form")) need("#aerr").textContent = "";
  if (t.id === "wword" || t.id === "wof") need("#wordinfo").textContent = wordInfo(valueOf("wof"), valueOf("wword"));
  if (t.id === "crel") showRelation(t.value);
  if (t.id === "reason") { itemOf(current()).reason = t.value; save(); }
});
// Another window, for example the reviewer's, may have saved in the meantime.
window.addEventListener("focus", () => { if (ui.user && data.run && !pending() && !isTyping()) void load().then(() => paint()); });
const isTyping = (): boolean => /^(TEXTAREA|INPUT|SELECT)$/.test(document.activeElement?.tagName ?? "");
window.addEventListener("resize", () => { if (data.run && ui.user) paint(["graph"]); });

const before = JSON.parse(sessionStorage.getItem("um2o") ?? "null") as { who: string; roles?: Role[]; role?: string } | null;
await load();
if (data.live) reloadOnChange();
if (before) { Object.assign(ui, { user: before.who, roles: before.roles ?? [before.role === "editor" ? "editor" : "reviewer"] }); await follow(); } else paint();
