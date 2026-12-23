// Turns the state into HTML. No events and no saving here.
import { within } from "./manual.ts";
import { D, all, counts, current, data, finder, forRoles, hits, is, isOpen, itemOf, model, openParts, say, selection, ui, visible, waiting } from "./store.ts";
import { gutters, paneTools } from "./panes.ts";
import { canEdit, openTerms } from "./edit.ts";
import { LEVELS } from "./forms.ts";
import { edgeId, onScreen, speaksOf, type Hit, type Selection } from "./select.ts";
import { alsoOf, heading, isLive, linesOf, linkLevel, linksOf, name, optionOf, problemsOf, propertyLevel, propId, statementLevel, termLevel, type Model, type Problem } from "./turtle.ts";
import type { Block, Excludable, Item, Kind, Link, Proposal, Stage, Term } from "./types.ts";

export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const bold = (s: string): string => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^_(.+)_$/, "<em>$1</em>");
const STAGE: Record<Stage, string> = { fundamental: "Fundamental concepts", frequent: "Words used often", instance: "Key examples", detail: "Rules and details" };
const KIND: Record<Kind, string> = { concept: "Concept", relation: "Relation", instances: "Instances", rule: "Rule", synonym: "Synonym", two_meanings: "One word, two meanings", contradiction: "Contradiction", outdated: "Outdated", property: "Property" };
const HELP: Record<string, string> = { PROPOSED: "Waiting for the ontology reviewer.", APPROVED: "Reviewed and accepted by the ontology reviewer.", REJECTED: "The ontology reviewer did not accept it, so it is no longer in the ontology.", DEPRECATED: "Will be removed soon. Every use in a manual gives a WARNING.", RETIRED: "No longer allowed. Every use in a manual gives an ERROR.", EXTRACTED: "Extracted by Claude. The ontology editor still has to decide.", DRAFT: "Written by an ontology editor, who still has to decide." };
const ROLES = { editor: ["Ontology editor", "Reviews what Claude extracted, adds own statements and proposes them"], reviewer: ["Ontology reviewer", "Approves or rejects proposals, and deprecates or retires elements"] };
const badge = (st: string): string => `<span class="st ${st}">${st}</span>`;
const button = (act: string, label: string, cls = ""): string => `<button class="b ${cls}" data-act="${act}">${label}</button>`;
const manualTitle = (block: string): string => data.manuals.find((m) => m.no === Number(block.split(".")[0]))?.title ?? "";

function sectionOf(block: string): string {
  const blocks = data.manuals.find((m) => m.no === Number(block.split(".")[0]))?.blocks ?? [];
  const at = blocks.findIndex((b) => b.id === block);
  if (at < 0) return "";
  return blocks.slice(0, at + 1).findLast((b) => b.type === "h2")?.plain ?? "";
}

/** Claude refers to block numbers. A person needs the name of the section. */
const readable = (text: string): string => text.replace(/\b\d+\.\d+\b/g, (id) => sectionOf(id) || id);

// --- Manual -----------------------------------------------------------------------------------------
const TAG: Record<Block["type"], string> = { h1: "h1", h2: "h2", h3: "h3", p: "p", ul: "li", ol: "li", tr: "tr" };
const GROUP: Partial<Record<Block["type"], string>> = { ul: "ul", ol: "ol", tr: "table" };
function blocksHtml(blocks: Block[]): string {
  let html = "", group = "";
  for (const b of blocks) {
    const next = GROUP[b.type] ?? "";
    if (next !== group) { html += (group && `</${group}>`) + (next && `<${next}>`); group = next; }
    const inner = b.type === "tr" ? b.text.split("|").map((c) => `<td>${bold(c.trim())}</td>`).join("") : bold(b.text);
    html += `<${TAG[b.type]} data-b="${b.id}">${inner}</${TAG[b.type]}>`;
  }
  return html + (group && `</${group}>`);
}

function partHtml(part: Excludable, blocks: Block[]): string {
  const state: "ASK" | "OUT" | "KEEP" = (D().excluded[part.from] ?? "ASK") as "ASK" | "OUT" | "KEEP";
  const title = { ASK: "Excludable", OUT: "Excluded from the ontology", KEEP: "Kept" }[state];
  const buttons = state === "ASK" ? `<button class="b sm" data-part="OUT">Exclude</button><button class="b sm" data-part="KEEP">Keep</button>`
    : `<button class="b sm" data-part="ASK">Undo this choice</button>${state === "KEEP" ? `<button class="b sm p" data-part="READ">Let Claude read this part</button>` : ""}`;
  const text = state === "KEEP" ? "Nothing has been extracted from this part yet. Reading it is a new request to Claude and costs a little." : esc(part.reason);
  return `<section class="ex ${state} ${ui.part === part.from ? "on" : ""}" data-ex="${part.from}"><p><b>${title}</b> ${text}</p><details ${state === "ASK" && part.kind === "story" ? "open" : ""}><summary>${esc(part.title)}</summary>${blocksHtml(blocks)}</details><div>${is("editor") ? buttons : ""}</div></section>`;
}

export function manualHtml(): string {
  const manual = data.manuals.find((m) => m.no === ui.man) ?? data.manuals[0];
  const parts = data.run?.excludable ?? [];
  let html = "", rest: Block[] = [];
  for (const b of manual.blocks) {
    const part = parts.find((e) => within(b.id, e));
    if (!part) { rest.push(b); continue; }
    if (part.from !== b.id) continue;
    html += blocksHtml(rest) + partHtml(part, manual.blocks.filter((x) => within(x.id, part)));
    rest = [];
  }
  const found = hits(), quotes: { block: string }[] = selection() ? found : current()?.quotes ?? [];
  const tabs = data.manuals.map((m) => { const n = quotes.filter((q) => q.block.startsWith(`${m.no}.`)).length; return `<button role="tab" data-man="${m.no}" aria-selected="${m.no === ui.man}" title="${esc(m.title)}"><span>${esc(m.title)}</span>${n ? `<i title="${selection() ? "Passages for the selection" : "Passages for this proposal"}">${n}</i>` : ""}</button>`; }).join("");
  const left = openParts().length;
  const bar = left ? `<span>${left} ${left === 1 ? "part looks" : "parts look"} excludable</span><button class="b sm" data-do="part">Check the next one</button>` : `<span>All excludable parts are checked</span>`;
  return `<div class="tabs" role="tablist" aria-label="Manuals">${tabs}</div>${selectionBar(found)}<div class="exbar">${bar}</div><div class="body doc" data-doc>${html}${blocksHtml(rest)}</div>`;
}

/** Puts an element around a piece of a block, one for each text node it crosses. */
function wrap(el: HTMLElement, start: number, end: number, make: () => HTMLElement): void {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  let at = 0;
  for (const node of nodes) {
    const [from, to] = [Math.max(start - at, 0), Math.min(end - at, node.data.length)];
    at += node.data.length;
    if (from >= to) continue;
    const range = document.createRange();
    range.setStart(node, from); range.setEnd(node, to);
    range.surroundContents(make());
  }
}
const element = (tag: string, cls: string, set: Record<string, string>): HTMLElement => { const el = document.createElement(tag); el.className = cls; Object.assign(el.dataset, set); return el; };

/** Every known word can be clicked, every quoted passage is marked, and the selection is yellow. */
export function highlight(root: HTMLElement): void {
  const find = finder(), found = hits(find), isSelected = !!selection(), cur = current();
  const blocks = new Map(data.manuals.flatMap((m) => m.blocks).map((b) => [b.id, b]));
  for (const el of root.querySelectorAll<HTMLElement>("[data-b]")) {
    const b = blocks.get(el.dataset.b!)!;
    if (!el.closest(".ex.OUT")) for (const f of find(b.plain)) wrap(el, onScreen(b, f.from), onScreen(b, f.to), () => element("span", "w", { w: f.ids.join(" "), at: `${b.id}:${f.from}` }));
  }
  const order = [...visible().filter((p) => p !== cur), cur];
  for (const p of order) for (const q of p?.quotes ?? []) {
    const el = root.querySelector<HTMLElement>(`[data-b="${q.block}"]`);
    if (el) markQuote(el, q.text, p, p === cur && !isSelected);
  }
  found.forEach((h, i) => {
    const el = root.querySelector<HTMLElement>(`[data-b="${h.block}"]`), b = blocks.get(h.block)!;
    if (el) wrap(el, onScreen(b, h.from), onScreen(b, h.to), () => element("mark", `${h.strong ? "sel" : "men"}${h.unsure ? " unsure" : ""}${i === ui.hit ? " now" : ""}`, {}));
  });
}
function markQuote(el: HTMLElement, text: string, p: Proposal, isCurrent: boolean): void {
  const start = el.textContent.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").indexOf(text);
  if (start >= 0) { wrap(el, start, start + text.length, () => element("mark", `${itemOf(p).st}${isCurrent ? " cur" : ""}`, { p: p.key })); return; }
  el.classList.add("whole");
  if (isCurrent) wrap(el, 0, el.textContent.length, () => element("mark", "cur", { p: p.key }));
}

/** Names the selection and leads from one passage to the next. */
function editSelection(s: Selection, m: Model): string {
  const owner = s.kind === "term" ? m.owner.get(s.id)?.proposal : s.link === "relation" ? m.props.get(s.prop)?.proposal : undefined;
  return owner && mayEdit(owner) ? `<button class="b sm" data-do="edit">Edit${s.kind === "link" ? " the relation" : ""}</button>` : "";
}
/** What one can do with the selected box or arrow, right where it was clicked. */
/** Why the reviewer cannot approve or reject it, and what has to happen first. */
const NOT_YET: Record<string, string> = {
  EXTRACTED: "Not proposed yet. An ontology editor has to propose it before you can approve it.", DRAFT: "It is a draft. An ontology editor has to propose it before you can approve it.",
  APPROVED: "Already approved.", REJECTED: "You rejected it. An ontology editor can rework it.", DEPRECATED: "Already marked as deprecated.", RETIRED: "Already retired.",
};
function termButtons(s: Extract<Selection, { kind: "term" }>, p: Proposal, m: Model): string {
  const owner = m.owner.get(s.id)?.proposal, { st } = itemOf(p);
  if (["DEPRECATED", "RETIRED"].includes(st)) return button("back", BACK[st]);
  const out = owner && mayEdit(owner) ? `${m.owner.get(s.id)!.term.type === "rule" ? "" : `<button data-do="merge">Make it a synonym</button>`}<button data-do="remove">Remove</button>` : "";
  return editSelection(s, m) + out + (isOpen(p) ? button("propose", "Propose", "p") : "");
}
/** First what the reviewer decides, then what the editor changes. */
function selectionButtons(p: Proposal, s: Selection, m: Model): string {
  const { st } = itemOf(p), decide = is("reviewer") && st === "PROPOSED" ? button("approve", "Approve", "p") + button("reject", "Reject") : "";
  const edit = !is("editor") ? "" : s.kind === "term" ? termButtons(s, p, m) : selectedLinkButtons(p, s, m);
  return decide + edit || (is("reviewer") ? `<span class="why">${NOT_YET[st] ?? ""}</span>` : "");
}
const idle = (): string => forRoles("Click a box or an arrow to change it.", "Click a box or an arrow to approve or reject it.", "Click a box or an arrow to change, approve or reject it.");
/** The level from which on the picture shows what the person looks at, if it is hidden now. */
function hiddenLevel(s: Selection | null, p: Proposal, m: Model): number {
  const items = D().items, l = s?.kind === "link" ? linksOf(p, items).find((x) => edgeIdOf(x, s) === edgeId(s)) : undefined;
  const level = s?.kind === "term" ? termLevel(s.id, m, items) : l ? linkLevel(l, m, items) : s ? 1 : statementLevel(p, m, items);
  return ui.show !== "this" && level > ui.maxLevel ? level : 0;
}
/** How far the person is at this level. */
function progressAt(level: number, m: Model): string {
  const all = visible().filter((p) => statementLevel(p, m, D().items) <= level), left = all.filter(waiting).length;
  const upTo = level > 1 ? `Levels 1 to ${level}` : "Level 1";
  return `${upTo}: ${left ? `${left} of ${all.length} statements wait for you.` : "no statement waits for you."}`;
}
const edgeIdOf = (x: Link, s: Extract<Selection, { kind: "link" }>): string => edgeId({ kind: "link", from: name(x.from), link: x.kind, prop: x.kind === "relation" ? propId(x) : s.prop, to: name(x.to) });
const selectionText = (s: Selection, m: Model): string => (s.kind === "term" ? labelOf(s.id, m) : `${labelOf(s.from, m)} ${s.link === "relation" ? m.props.get(s.prop)?.label ?? s.prop : { is_a: "is a", not_a: "is not a" }[s.link]} ${labelOf(s.to, m)}`);
export function pictureBar(): string {
  const s = selection(), m = model(), p = current();
  const deep = hiddenLevel(s, p, m);
  if (deep) return `<span class="why">${!s ? "The open statement" : s.kind === "term" ? `“${esc(labelOf(s.id, m))}”` : "This relation"} shows from level ${deep} on.</span><button data-lv="${deep}">Show level ${deep}</button>`;
  if (!s) return `<span class="why">${ui.show === "this" ? idle() : progressAt(ui.maxLevel, m)}</span>`;
  const what = selectionText(s, m);
  return `<b title="${esc(what)}">${esc(what)}</b>${selectionButtons(p, s, m)}`;
}
function selectedLinkButtons(p: Proposal, s: Extract<Selection, { kind: "link" }>, m: Model): string {
  const l = linksOf(p, D().items).find((x) => edgeIdOf(x, s) === edgeId(s));
  return l ? linkButtons(p, l, l.at, false) || `<span class="why">It cannot be changed while it is ${itemOf(p).st}.</span>` : editSelection(s, m);
}
function selectionBar(found: Hit[]): string {
  const s = selection(), m = model();
  if (!s) return "";
  const what = s.kind === "term" ? `<b>${esc(labelOf(s.id, m))}</b>` : `<b>${esc(labelOf(s.from, m))}</b> ${esc(s.link === "relation" ? m.props.get(s.prop)?.label ?? s.prop : { is_a: "is a", not_a: "is not a" }[s.link])} <b>${esc(labelOf(s.to, m))}</b>`;
  const hit = found[ui.hit];
  const kind = !hit ? "" : hit.strong ? "says what it is" : hit.unsure ? "may mean something else" : "mentions it";
  const steps = found.length ? `<span class="steps"><button class="b sm" data-hit="-1" aria-label="Previous passage">‹</button><span>${ui.hit + 1} of ${found.length}</span><button class="b sm" data-hit="1" aria-label="Next passage">›</button><i>${kind}</i></span>` : `<span class="steps"><i>The manuals do not mention it.</i></span>`;
  const others = s.kind === "term" ? otherMeanings(s.id).map((id) => `<button class="b sm" data-meaning="${esc(id)}">${esc(labelOf(id, m))}</button>`).join("") : "";
  return `<div class="selbar"><span>${what}</span>${editSelection(s, m)}${steps}<button class="b sm x" data-do="unselect" aria-label="Clear the selection">✕</button>${others ? `<span class="others">The same word also means: ${others}</span>` : ""}</div>`;
}
const labelOf = (id: string, m: Model): string => m.owner.get(id)?.term.label ?? m.props.get(id)?.label ?? id;
/** Elements that share a word with this one, as "lead" does. */
function otherMeanings(id: string): string[] {
  const m = model(), find = finder();
  const words = [labelOf(id, m), ...alsoOf(id, m.live, D().items)].map((w) => w.replace(/\s*\(.*\)/, ""));
  return [...new Set(words.flatMap((w) => find(w)).filter((f) => f.ids.includes(id)).flatMap((f) => f.ids))].filter((x) => x !== id);
}

// --- Proposals --------------------------------------------------------------------------------------
const quotesHtml = (p: Proposal): string => p.quotes.map((q) => `<blockquote class="q"><cite>${esc(manualTitle(q.block))}, ${esc(sectionOf(q.block))}</cite><span>${esc(q.text)}</span></blockquote>`).join("");
function linkText(l: Link, m: Model): string {
  const label = (id: string): string => m.owner.get(name(id))?.term.label ?? id;
  const verb = l.kind === "is_a" ? "is a" : l.kind === "not_a" ? "is not a" : m.props.get(propId(l))?.label ?? l.label;
  return `<b>${esc(label(l.from))}</b> ${esc(verb)} <b>${esc(label(l.to))}</b>`;
}
const exceptText = (terms: string[] | undefined, m: Model): string => (terms?.length ? `, except ${esc(terms.map((t) => m.owner.get(name(t))?.term.label ?? t).join(", "))}` : "");
const TYPE: Record<Term["type"], string> = { class: "concept", individual: "instance", rule: "rule", open: "concept or instance?" };
const mayEdit = (p: Proposal): boolean => is("editor") && canEdit(p);
const editButton = (p: Proposal, what: string): string => (mayEdit(p) ? `<button data-edit="${esc(what)}">Edit</button>` : "");

/** What this statement defines. */
function elementsHtml(p: Proposal, m: Model): string {
  const option = optionOf(p, D().items), rows = (option?.terms ?? []).filter((t) => m.owner.get(name(t.id))?.proposal === p)
    .map((t) => `<div><span><b>${esc(t.label)}</b> <small>${TYPE[t.type]}, level ${termLevel(name(t.id), m, D().items)}${t.altLabels.length ? `, also ${esc(t.altLabels.join(", "))}` : ""}</small>${t.description ? `<em>${esc(t.description)}</em>` : ""}</span>${editButton(p, `term:${name(t.id)}`)}</div>`);
  rows.push(...(option?.words ?? []).map((w, i) => `<div><span><b>${esc(w.word)}</b> <small>another word for ${esc(labelOf(w.of, m))}</small></span>${editButton(p, `word:${i}`)}</div>`));
  rows.push(...(option?.properties ?? []).map((x, i) => `<div><span><b>${esc(x.label)}</b> <small>of ${esc(labelOf(x.of, m))}, level ${propertyLevel(x.id, m, D().items)}${x.unit ? `, in ${esc(x.unit)}` : ""}${x.value ? `: ${esc(x.value)}` : ""}</small>${x.description ? `<em>${esc(x.description)}</em>` : ""}</span>${editButton(p, `property:${i}`)}</div>`));
  return rows.length ? `<div class="links"><span class="fl">In this statement</span>${rows.join("")}</div>` : "";
}
/** An open term waits for a choice. The reviewer cannot approve it before. */
const openHtml = (p: Proposal, m: Model): string => (["EXTRACTED", "DRAFT", "PROPOSED"].includes(itemOf(p).st) ? openTerms(p, m) : []).map((t) => `<div class="ask1"><p>Is <b>${esc(t.label)}</b> a concept or an instance?</p><p class="why">A concept is a kind of thing, an instance is one certain thing. It has to be clear before the approval.</p><div><button class="b sm" data-settle="class" data-id="${esc(name(t.id))}">A concept</button><button class="b sm" data-settle="individual" data-id="${esc(name(t.id))}">An instance</button></div></div>`).join("");
function linkButtons(p: Proposal, l: Link, i: number, isOff: boolean): string {
  if (!mayEdit(p)) return "";
  if (isOff) return `<button data-link="${i}">Put back</button>`;
  return editButton(p, `link:${i}`) + (l.kind === "relation" ? `<button data-move="${i}">Move to a description</button>` : "") + `<button data-link="${i}">Remove</button>`;
}
function linksHtml(p: Proposal, m: Model): string {
  const option = optionOf(p, D().items);
  if (!option?.links.length) return "";
  const off = itemOf(p).off ?? [];
  return `<div class="links rel"><span class="fl">Relations in the picture</span>${option.links.map((l, i) => `<div class="${off.includes(i) ? "off" : ""}"><span>${linkText(l, m)}${exceptText(itemOf(p).except?.[i], m)} <small>level ${linkLevel(l, m, D().items)}</small></span><p>${linkButtons(p, l, i, off.includes(i))}</p></div>`).join("")}</div>`;
}

function editorForm(p: Proposal, m: Model): string {
  const item = itemOf(p), many = p.options.length > 1;
  const answers = many ? `<div class="card" style="gap:8px" role="radiogroup" aria-label="Answers">${p.options.map((o, i) => `<label class="o"><input type="radio" name="option" data-option="${i}" ${item.option === i ? "checked" : ""}><span><b>${esc(o.label)}</b>${esc(o.effect)}</span></label>`).join("")}</div>` : "";
  const statement = ui.editing ? `<div><label class="fl" for="say">Statement in the ontology</label><textarea id="say">${esc(say(p))}</textarea></div>` : many && say(p) ? `<p><span class="fl">Goes into the ontology as</span>${esc(say(p))}</p>` : "";
  const reason = p.kind === "contradiction" ? `<div><label class="fl" for="reason">Why did you decide this way? (one sentence for the ontology reviewer)</label><textarea id="reason">${esc(item.reason ?? "")}</textarea></div>` : "";
  return answers + statement + elementsHtml(p, m) + linksHtml(p, m) + reason;
}
const editorButtons = (item: Item, many: boolean): string => button("propose", many ? "Propose this answer" : "Propose", "p") + button("edit", ui.editing ? "Done editing" : "Reword") + button("drop", item.st === "EXTRACTED" ? "Exclude" : "Discard") + button("next", "Later");

function facts(p: Proposal): string {
  const item = itemOf(p), option = optionOf(p, D().items);
  return (p.options.length > 1 && option ? `<p><span class="fl">The editor’s answer</span>${esc(option.label)}</p>` : "")
    + (item.reason ? `<p><span class="fl">The editor’s reason</span>${esc(item.reason)}</p>` : "")
    + (option?.manualTodo ? `<p><span class="fl">To do in the manual</span>${esc(readable(option.manualTodo))}</p>` : "")
    + (is("reviewer") && ["APPROVED", "DEPRECATED"].includes(item.st) && (option?.terms.length ?? 0) > 1 ? `<p class="why">Deprecating or retiring takes the whole statement: ${esc(option!.terms.map((t) => t.label).join(", "))}. To take out only one of them, the ontology editor selects it and presses “Remove”.</p>` : "");
}
const rejectForm = (isChange: boolean): string => `${isChange ? `<p class="why">You reject only the change. The approved version stays in the ontology.</p>` : ""}<fieldset id="why"><legend>Why do you reject it?</legend>${["Incorrect", "Not needed", "Not properly modelled"].map((x) => `<label class="o"><input type="radio" name="why" value="${x}"><span><b>${x}</b></span></label>`).join("")}</fieldset><div><label class="fl" for="note">Note for the editor (optional)</label><textarea id="note"></textarea></div>`;
const REVIEW: Record<string, string> = {
  PROPOSED: button("approve", "Approve", "p") + button("reject", "Reject"),
  APPROVED: button("deprecate", "Mark as deprecated") + button("retire", "Retire"),
  DEPRECATED: button("retire", "Retire", "p") + button("approve", "Approve again"),
  RETIRED: button("deprecate", "Back to deprecated"),
};
const BACK: Record<string, string> = { PROPOSED: "Take it back and change it", APPROVED: "Change it (starts a draft)", REJECTED: "Rework it as a draft", DEPRECATED: "Bring it back as a draft", RETIRED: "Bring it back as a draft" };
function otherButtons(st: string): string {
  if (ui.rejecting) return button("rejectnow", "Reject", "p") + button("cancel", "Cancel");
  const review = is("reviewer") ? REVIEW[st] ?? "" : "", back = is("editor") && Object.hasOwn(BACK, st) ? button("back", BACK[st]) : "";
  return review + back + button("next", is("reviewer") && st === "PROPOSED" ? "Later" : forRoles("Next open element", "Next to review", "Next one that waits"));
}

function problemHtml(x: Problem, i: number, m: Model): string {
  const label = (id: string): string => m.owner.get(name(id))?.term.label ?? id;
  const { exception } = x;
  const fix = exception && is("editor") ? `<button class="b sm p" data-fix="${i}">Make ${esc(label(exception.term))} an exception</button>` : "";
  const show = x.path.map((s) => `<button class="b sm" data-p="${esc(s.proposal.key)}">Go to “${esc(label(s.link.from))} ${s.link.kind === "not_a" ? "is not a" : "is a"} ${esc(label(s.link.to))}”</button>`).join("");
  return `<div class="prob"><b>These do not fit together</b>${esc(x.text)}<div>${fix}${show}</div></div>`;
}

/** Approved with a rejection on it: the last change was turned down and the approved version stayed. */
const rejectedText = (item: Item): string => ({ REJECTED: "Rejected", APPROVED: "Change rejected" } as Record<string, string>)[item.st] ?? "Rejected before";
function helpText(st: string, open: boolean): string {
  if (is("reviewer") && st === "PROPOSED") return "Proposed. You can approve or reject it.";
  return is("reviewer") && open ? NOT_YET[st] : HELP[st];
}
function cardHtml(p: Proposal, m: Model): string {
  const item = itemOf(p), edit = is("editor") && isOpen(p), many = p.options.length > 1;
  const problems = isLive(item) ? problemsOf(p, D().items, m) : [];
  return `<div class="card"><p class="kind"><b class="${p.kind === "contradiction" ? "warn" : ""}">${KIND[p.kind]}</b> ${badge(item.st)}</p><p class="say">${esc(edit && many || !say(p) ? p.question : say(p))}</p>${edit ? "" : `<p class="why">${helpText(item.st, isOpen(p))}</p>`}`
    + quotesHtml(p) + `<p class="why">${esc(readable(p.why))}</p>`
    + (item.rejected ? `<div class="rej"><b>${rejectedText(item)} by the ontology reviewer</b>${esc(item.rejected)}</div>` : "")
    + openHtml(p, m)
    + (edit ? editorForm(p, m) : facts(p) + elementsHtml(p, m) + linksHtml(p, m) + (ui.rejecting ? rejectForm(!!item.approvedItem) : ""))
    + problems.map((x, i) => problemHtml(x, i, m)).join("")
    + (ui.error ? `<p class="err" role="alert">${esc(ui.error)}</p>` : "")
    + `<div class="acts">${edit ? editorButtons(item, many) : otherButtons(item.st)}</div></div>`;
}

export function listHtml(): string {
  const m = model(), cur = current(), sel = selection();
  const isHit = (p: Proposal): string => (sel && isLive(itemOf(p)) && speaksOf(p, sel, D().items) ? " hit" : "");
  const row = (p: Proposal): string => p === cur ? `<div class="open${isHit(p)}" data-open>${cardHtml(p, m)}</div>`
    : `<button class="row${isHit(p)}" data-p="${esc(p.key)}"><span>${esc(p.options.length > 1 && isOpen(p) ? p.question : say(p) || p.question)}</span>${badge(itemOf(p).st)}<small>${KIND[p.kind]}, level ${statementLevel(p, m, D().items)}${itemOf(p).st === "APPROVED" && itemOf(p).rejected ? ", change rejected" : ""}</small></button>`;
  const inside = visible().filter((p) => itemOf(p).st !== "REJECTED"), rejected = visible().filter((p) => itemOf(p).st === "REJECTED");
  const stages = (Object.keys(STAGE) as Stage[]).map((stage) => {
    const ps = inside.filter((p) => p.stage === stage);
    const done = ps.filter((p) => !isOpen(p) && !(is("reviewer") && itemOf(p).st === "PROPOSED")).length;
    return ps.length ? `<h3><span>${STAGE[stage]}</span><span>${done} of ${ps.length} ${is("reviewer") ? "reviewed" : "decided"}</span></h3>${ps.map(row).join("")}` : "";
  }).join("");
  return stages + (rejected.length ? `<h3><span>Rejected, removed from the ontology</span><span>${rejected.length}</span></h3>${rejected.map(row).join("")}` : "");
}

// --- File -------------------------------------------------------------------------------------------
/** Line by line: "d" removed, "a" added, "" unchanged (longest common subsequence). */
function diff(before: string[], now: string[]): ["d" | "a" | "", string][] {
  const same = Array.from({ length: before.length + 1 }, () => new Array<number>(now.length + 1).fill(0));
  for (let i = before.length - 1; i >= 0; i--) for (let j = now.length - 1; j >= 0; j--) same[i][j] = before[i] === now[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
  const out: ["d" | "a" | "", string][] = [];
  let i = 0, j = 0;
  while (i < before.length || j < now.length) {
    if (i < before.length && j < now.length && before[i] === now[j]) { out.push(["", now[j]]); i++; j++; }
    else if (i < before.length && (j >= now.length || same[i + 1][j] >= same[i][j + 1])) out.push(["d", before[i++]]);
    else out.push(["a", now[j++]]);
  }
  return out;
}
/** Which lines of the file belong to the selection: "c" says what it is, "m" uses it. */
function lineMarks(s: Selection, lines: string[]): string[] {
  const has = (text: string, id: string): boolean => new RegExp(`:${id}(?![A-Za-z0-9_])`).test(text);
  let subject = "";
  return lines.map((text) => {
    if (text.startsWith(":")) subject = text.slice(1).split(" ")[0];
    if (!text) subject = "";
    if (s.kind === "term") return subject === s.id && !/^:\S+ :/.test(text) ? " c" : has(text, s.id) ? " m" : "";
    if (s.link !== "relation") return subject === s.from && has(text.replace(`:${s.from} `, ""), s.to) ? " c" : "";
    return (subject === s.prop && !/^:\S+ :/.test(text)) || (has(text, s.prop) && has(text, s.from) && has(text, s.to)) ? " c" : "";
  });
}
export function fileHtml(): string {
  const m = model(), items = D().items, cur = current(), sel = selection();
  let no = 0, html = "";
  const line = (text: string, cls: string): void => { const del = cls.startsWith("d"); html += `<div class="${cls}"><i>${del ? "" : ++no}</i>${del ? "-" : cls.startsWith("a") ? "+" : " "} ${esc(text)}</div>`; };
  all().forEach((p, i) => {
    const item = items[p.key], now = linesOf(p, items, m), before = item.approvedAs ?? (item.st === "APPROVED" ? now : []), c = p === cur && !sel ? " c" : "";
    if (!now.length && !before.length) { if (p === cur) html += `<div class="c"><i></i>  ${isLive(item) ? "# No change until you choose an answer" : "# This element is not in the file"}</div>`; return; }
    line(heading(i + 1), (item.st === "APPROVED" || item.approvedAs ? "" : "a") + c);
    const rows = diff(before, now), marks = sel ? lineMarks(sel, rows.map((x) => x[1])) : [];
    rows.forEach(([mark, text], at) => line(text, mark + c + (marks[at] ?? "")));
    line("", "");
  });
  return `<div class="body" data-ttl><pre>${html}</pre></div>`;
}

// --- Frame ------------------------------------------------------------------------------------------
export function countsHtml(): string {
  const c = counts();
  return ["EXTRACTED", "DRAFT", "PROPOSED", "APPROVED", "REJECTED", "DEPRECATED", "RETIRED"].map((s) => `<span>${badge(s)} ${c[s] ?? 0}</span>`).join("") + (c.todo ? `<span>To-dos for manuals ${c.todo}</span>` : "");
}
const pan = (no: number, title: string, sub: string, slot: string, cls = ""): string => `<section class="pan p${no}"><h2>${title}<small>${sub}</small>${paneTools}</h2><div class="body ${cls}" data-s="${slot}" ${["manual", "file"].includes(slot) ? 'style="display:flex;flex-direction:column;overflow:hidden"' : ""}></div></section>`;
/** One entry for each way of working. "questions" and "map" join here later and reuse the same slots. */
export const LAYOUT = {
  workbench: { cls: "A", html: () => pan(1, "Manual", "Yellow is what you selected", "manual") + pan(2, "Proposals", "Basic ideas first", "list", "list") + pan(3, "Picture", `<select id="show" aria-label="What to show"><option value="this">this proposal</option><option value="concepts">concepts by level</option><option value="rules">concepts and rules by level</option></select> <span class="lv" role="group" aria-label="Show the ontology up to this level">Level <span>${[1, 2, 3, 4].map((l) => `<button data-lv="${l}" title="${l}: ${LEVELS[l]}">${l}</button>`).join("")}</span></span>`, "graph", "g") + pan(4, "ontology.owl.ttl", `<span id="saved"></span>`, "file") + gutters },
};

export const loginHtml = (last: string): string => `<form class="login" id="login"><div><h1>UserManual2Ontology</h1><p class="why">Tell us who you are. There is no password: your roles only decide which steps you see.</p></div><div><label class="fl" for="uname">Your name</label><input type="text" id="uname" autocomplete="off" value="${esc(last)}"></div><fieldset><legend>Your roles: choose one or both</legend>${Object.entries(ROLES).map(([k, [a, b]]) => `<label class="o"><input type="checkbox" name="role" value="${k}"><span><b>${a}</b>${b}</span></label>`).join("")}</fieldset><p class="err" id="lerr" role="alert"></p><button class="b p">Continue</button></form>`;
export const startHtml = (error: string): string => `<div class="start"><h1>Build an ontology from these manuals</h1><ul>${data.manuals.map((m) => `<li>${esc(m.title)}</li>`).join("")}</ul><p>Claude reads them, marks the parts that do not belong in an ontology, and proposes concepts, relations and rules. You decide about each one.</p><p class="why">This sends the manuals to the Claude API and takes a few minutes.</p>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}${is("editor") ? `<button class="b p" data-do="read">Let Claude read the manuals</button>` : `<p>An ontology editor has to start this.</p>`}</div>`;
export const progressHtml = (seconds: number, chars: number): string => `<div class="start"><h1>Claude is reading the manuals</h1><progress></progress><p>${chars ? `Writing the proposals, ${Math.round(chars / 1000)} thousand characters so far.` : "Reading and thinking. Nothing is written yet."} ${seconds} seconds.</p></div>`;
export function infoHtml(): string {
  const run = data.run!;
  const cost = run.usage.reduce((n, u) => n + (u.costUsd ?? 0), 0);
  return `<h2>About this run</h2><p>${run.usage.map((u) => `${esc(u.model)}: ${u.inputTokens} tokens in, ${u.outputTokens} tokens out, ${u.seconds} seconds`).join("<br>")}</p><p>Estimated cost: $${cost.toFixed(2)}</p><p><b>Left out by the check in code:</b> ${run.dropped.length ? "" : "nothing"}</p>${run.dropped.length ? `<ul>${run.dropped.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}<div class="acts">${is("editor") ? `<button class="b" data-do="reread">Start again with a new run</button>` : ""}<button class="b p" data-do="close">Close</button></div>`;
}
