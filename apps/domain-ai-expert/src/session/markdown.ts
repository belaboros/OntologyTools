// The Markdown export of a conversation (FR-20): every question, its steps (spec 0009, FR-15), answer,
// verdict, citation and chain.
import type { AnswerEvent, ChainDto, ClashDto } from "../api/index.ts";

export interface TranscriptStep {
  name: string;
  input: unknown;
  error?: string;
}

export interface TranscriptTurn {
  question: string;
  /** The turn's tool calls, in order (spec 0009, FR-15). */
  steps?: TranscriptStep[];
  answer?: AnswerEvent;
  error?: string;
}

function chainLines(node: ChainDto | ClashDto, depth: number): string[] {
  const pad = "  ".repeat(depth);
  const own = "triple" in node ? [`${pad}- \`${node.triple}\`${node.rule ? ` ← ${node.rule}` : node.kind === "stated" ? " (stated)" : ` (${node.kind})`}`] : [`${pad}- clash ${node.rule}`];
  const kids = node.children.flatMap((c) => chainLines(c, depth + 1));
  const refuted = (node.refutations ?? []).flatMap((r) => [`${pad}  - assume \`${r.assumption}\`, refuted by:`, ...chainLines(r.clash, depth + 2)]);
  return [...own, ...kids, ...refuted];
}

function verdictLines(a: AnswerEvent): string[] {
  return a.verdicts.flatMap((table) => [
    "", `Verdict: **${table.overall}**`, "", "| Part | Verdict |", "|------|---------|",
    ...table.parts.map((p) => `| ${p.text.replace(/\|/g, "\\|")} | ${p.verdict} |`),
  ]);
}

function citationLines(a: AnswerEvent): string[] {
  if (a.citations.length === 0) return [];
  return ["", "Citations:", ...a.citations.flatMap((c) => {
    const labels = [c.status, c.unconfirmed ? "unconfirmed" : "", c.dependsOnInconsistency ? "depends on an inconsistency" : ""].filter(Boolean).join(", ");
    return [`- \`${c.triple ?? c.raw}\` (${labels})`, ...(c.chain ? chainLines(c.chain, 1) : [])];
  })];
}

function stepLines(steps: readonly TranscriptStep[] | undefined): string[] {
  if (!steps || steps.length === 0) return [];
  return ["", "Steps:", ...steps.map((s, i) => `${i + 1}. ${s.name} \`${JSON.stringify(s.input)}\`${s.error ? `: failed: ${s.error}` : ""}`)];
}

function answerLines(a: AnswerEvent): string[] {
  const lines = ["", a.text];
  if (a.notice) lines.push("", `_${a.notice}_`);
  if (a.flagged) lines.push("", "**Contains unverified evidence.**");
  if (a.notCovered !== undefined) lines.push("", `Not covered: ${a.notCovered}`);
  return [...lines, ...verdictLines(a), ...citationLines(a)];
}

export function toMarkdown(file: string, turns: readonly TranscriptTurn[]): string {
  const lines = [`# Conversation about ${file}`];
  turns.forEach((turn, i) => {
    lines.push("", `## ${i + 1}. ${turn.question.split("\n")[0]}`, "", ...turn.question.split("\n").map((l) => `> ${l}`));
    lines.push(...stepLines(turn.steps));
    if (turn.answer) lines.push(...answerLines(turn.answer));
    if (turn.error) lines.push("", `Error: ${turn.error}`);
  });
  return `${lines.join("\n")}\n`;
}
