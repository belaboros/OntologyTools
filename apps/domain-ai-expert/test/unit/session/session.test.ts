import { describe, expect, it } from "vitest";
import type { StreamEvent } from "../../../src/api/index.ts";
import type { Recording } from "../../../src/model/index.ts";
import { loadSession } from "../../../src/session/index.ts";
import { fixture } from "../../support/fixtures.ts";
import { config, session } from "../../support/session.ts";

const reply = (text: string) => ({ content: [{ type: "text", text }], stop_reason: "end_turn" as const, usage: { input_tokens: 10, output_tokens: 5 } });

describe("loading (FR-2, FR-18, spec edge cases)", () => {
  it("summarises a loaded file", () => {
    const { session: s } = session("acme-v2.owl.ttl");
    expect(s.summary).toMatchObject({ file: "acme-v2.owl.ttl", inconsistencies: [], ignoredImports: [] });
    expect(s.summary.statedTriples).toBeGreaterThan(300);
    expect(s.summary.inferredTriples).toBeGreaterThan(50);
  });

  it("refuses a file above the size limit", () => {
    const result = loadSession("big.ttl", fixture("acme-v2.owl.ttl"), config({ responses: [] }, { maxFileBytes: 1000 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/larger than 1000 bytes/);
  });

  it("reports a syntax error with its line instead of a session", () => {
    const result = loadSession("syntax-error.ttl", fixture("syntax-error.ttl"), config({ responses: [] }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.line).toBeGreaterThanOrEqual(6);
  });

  it("reports inconsistencies with their chains (AC-17)", () => {
    const { session: s } = session("inconsistent.ttl");
    expect(s.summary.inconsistencies).toHaveLength(1);
    const clash = s.summary.inconsistencies[0]!;
    expect(clash.rule).toBe("cax-dw");
    expect(clash.children.map((c) => c.triple)).toEqual([":Cat owl:disjointWith :Dog", ":Tom a :Cat", ":Tom a :Dog"]);
    expect(clash.children[2]!.kind).toBe("inferred");
  });
});

describe("chat through the session (FR-13, FR-14)", () => {
  const rec: Recording = { responses: [reply("One [[:LAB a :Environment]]."), reply("Two [[:DEV a :Environment]]."), reply("Three [[:ACC a :Environment]].")] };

  it("sends a teacher-level change as a mid-conversation system message, once", async () => {
    const { session: s, model } = session("acme-v2.owl.ttl", rec);
    await s.chat({ message: "What is an environment?", level: 1, showTechnical: false }, () => undefined);
    await s.chat({ message: "And LAB?", level: 1, showTechnical: false }, () => undefined);
    expect(model.requests[0]!.messages.map((m) => m.role)).toEqual(["user", "system"]);
    expect(JSON.stringify(model.requests[0]!.messages[1])).toContain("Teacher level is now 1");
    expect(model.requests[1]!.messages.filter((m) => m.role === "system")).toHaveLength(1);
  });

  it("starts afresh after a new conversation (AC-12 session part)", async () => {
    const { session: s, model } = session("acme-v2.owl.ttl", rec);
    await s.chat({ message: "first", level: 3, showTechnical: false }, () => undefined);
    s.newConversation();
    await s.chat({ message: "second", level: 3, showTechnical: false }, () => undefined);
    expect(JSON.stringify(model.requests[1]!.messages)).not.toContain("first");
    expect(s.transcript()).toHaveLength(1);
  });

  it("streams the agent's events to the caller", async () => {
    const { session: s } = session("acme-v2.owl.ttl", rec);
    const events: StreamEvent[] = [];
    await s.chat({ message: "q", level: 3, showTechnical: false }, (e) => events.push(e));
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(["text_delta", "answer", "usage"]));
  });

  it("treats elements named in the message as exempt from the level filter", () => {
    const { session: s } = session("acme-v2.owl.ttl");
    const named = s.namedIn("Can a PromotionStep go from DEV to PRD?");
    expect([...named].map((i) => i.split("#")[1])).toEqual(expect.arrayContaining(["PromotionStep", "DEV", "PRD"]));
  });
});

describe("element view (FR-16)", () => {
  it("lists an element's stated and inferred triples, inferred ones with their chain", () => {
    const { session: s } = session("acme-v2.owl.ttl");
    const view = s.element(":LAB_to_DEV")!;
    expect(view.element).toBe(":LAB_to_DEV");
    const inferred = view.triples.find((t) => t.triple === ":LAB_to_DEV rdfs:subClassOf :ProcessStep")!;
    expect(inferred.status).toBe("inferred");
    expect(inferred.chain?.rule).toBe("scm-sco");
    expect(view.triples.some((t) => t.status === "stated")).toBe(true);
    expect(s.element(":Nope")).toBeUndefined();
  });
});
