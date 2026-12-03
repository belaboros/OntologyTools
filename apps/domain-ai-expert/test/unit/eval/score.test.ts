import { describe, expect, it } from "vitest";
import type { AnswerEvent, CitationDto } from "../../../src/api/index.ts";
import { GoldenItem, report, runGolden, scoreItem } from "../../../src/eval/index.ts";
import { parseRecording, ReplayModelClient } from "../../../src/model/index.ts";
import { fixture } from "../../support/fixtures.ts";

const item = (raw: Record<string, unknown>) => GoldenItem.parse({ input: "x", ...raw });
const cite = (triple: string, status: CitationDto["status"] = "stated", chain?: CitationDto["chain"]): CitationDto => ({ raw: triple, start: 0, end: 0, status, ...(status === "unverified" ? {} : { triple }), iris: [], ...(chain ? { chain } : {}), unconfirmed: false, dependsOnInconsistency: false });
const answer = (extra: Partial<AnswerEvent> = {}): AnswerEvent => ({ type: "answer", text: "", citations: [], flags: { unverified: false, noEvidence: false }, flagged: false, verdicts: [], searches: [], capReached: false, ...extra });

describe("scoring one golden item (FR-19, plan pass rule)", () => {
  it("passes a question whose required IRIs are cited, also inside a chain", () => {
    const q = item({ id: "Q3", kind: "question", requiredIris: [":LAB_to_DEV", ":ProcessStep", ":PromotionStep"] });
    const chain = { triple: ":LAB_to_DEV rdfs:subClassOf :ProcessStep", kind: "inferred" as const, rule: "scm-sco", children: [{ triple: ":LAB_to_DEV rdfs:subClassOf :PromotionStep", kind: "stated" as const, children: [] }] };
    expect(scoreItem(q, { answer: answer({ citations: [cite(":LAB_to_DEV rdfs:subClassOf :ProcessStep", "inferred", chain)] }) })).toEqual({ pass: true, reasons: [] });
  });

  it("fails on an unverified citation, a missing required IRI, or a forbidden citation", () => {
    const q = item({ id: "T1", kind: "teacher", requiredIris: [":PlatformResource"], forbiddenCitations: [":ProcessStep"] });
    const r = scoreItem(q, { answer: answer({ citations: [cite(":Dashboard rdfs:subClassOf :Environment", "unverified"), cite(":PromotionStep rdfs:subClassOf :ProcessStep")] }) });
    expect(r.pass).toBe(false);
    expect(r.reasons.join("; ")).toMatch(/unverified/);
    expect(r.reasons.join("; ")).toMatch(/missing :PlatformResource/);
    expect(r.reasons.join("; ")).toMatch(/forbidden :ProcessStep/);
  });

  it("does not count a required IRI that appears only in an unverified citation", () => {
    const q = item({ id: "Q1", kind: "question", requiredIris: [":PlatformResource"] });
    expect(scoreItem(q, { answer: answer({ citations: [cite(":PlatformResource rdfs:subClassOf :Nope", "unverified")] }) }).reasons).toContain("missing :PlatformResource");
  });

  it("compares statement verdicts with the check_statement result, not the prose", () => {
    const s = item({ id: "S6", kind: "statement", expect: { overall: "Partly", parts: ["True", "Unknown"] } });
    const table = (overall: "True" | "Partly", parts: ("True" | "Unknown")[]) => ({ overall, parts: parts.map((verdict) => ({ text: "p", verdict, basis: [] })) });
    expect(scoreItem(s, { answer: answer({ text: "This is False.", verdicts: [table("Partly", ["True", "Unknown"])] }) }).pass).toBe(true);
    expect(scoreItem(s, { answer: answer({ verdicts: [table("True", ["True"])] }) }).reasons.join()).toMatch(/verdict/);
    expect(scoreItem(s, { answer: answer() }).reasons.join()).toMatch(/no check_statement/);
  });

  it("needs the not-covered marker, no citations and a search for out-of-scope items (AC-9)", () => {
    const o = item({ id: "O1", kind: "out-of-scope" });
    expect(scoreItem(o, { answer: answer({ notCovered: "cost", searches: [["cost"]] }) }).pass).toBe(true);
    const r = scoreItem(o, { answer: answer({ citations: [cite(":LAB a :Environment")] }) });
    expect(r.reasons).toEqual(["no not-covered marker", "cites 1 triple(s)", "ran no search"]);
  });

  it("fails an answer that cites no evidence, even without required IRIs (spec edge case)", () => {
    const q = item({ id: "Q9", kind: "question" });
    expect(scoreItem(q, { answer: answer({ flags: { unverified: false, noEvidence: true }, flagged: true }) })).toEqual({ pass: false, reasons: ["cites no evidence"] });
  });

  it("fails a turn that ended in an error", () => {
    expect(scoreItem(item({ id: "Q1", kind: "question" }), { error: "auth: rejected" })).toEqual({ pass: false, reasons: ["error: auth: rejected"] });
  });
});

describe("running the golden set (AC-18)", () => {
  it("runs each item in a fresh session and reports per item and overall, with the exit code", async () => {
    const items = [item({ id: "O1-k8s", kind: "out-of-scope" }), item({ id: "Q9-dash", kind: "question", requiredIris: [":Dashboard"] })];
    const recordings: Record<string, string> = { "O1-k8s": "not-covered.json", "Q9-dash": "three-citations.json" };
    const results = await runGolden({
      items,
      file: "acme-v2.owl.ttl",
      text: fixture("acme-v2.owl.ttl"),
      model: (it) => new ReplayModelClient(parseRecording(fixture(`recordings/${recordings[it.id]}`))),
      settings: { modelId: "claude-opus-5-5", maxToolCalls: 10, env: {} },
    });
    expect(results.map((r) => [r.id, r.pass])).toEqual([["O1-k8s", true], ["Q9-dash", false]]);
    const out = report(results);
    expect(out.lines[0]).toMatch(/^PASS O1-k8s/);
    expect(out.lines[1]).toMatch(/^FAIL Q9-dash .*unverified/);
    expect(out.summary).toMatch(/1\/2 passed \(50\.0 %\)/);
    expect(out.exitCode).toBe(1);
    expect(report(results.slice(0, 1)).exitCode).toBe(0);
  });
});
