import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractMarkers, verifyAnswer } from "../../../src/citations/index.ts";
import { FIXTURES } from "../../support/fixtures.ts";
import { reasonFixture } from "../../support/reasoning.ts";

const acme = reasonFixture("acme-v2.owl.ttl");
const verify = (text: string) => verifyAnswer(acme.ontology, acme.reasoning, text);

function recordedText(name: string): string {
  const rec = JSON.parse(readFileSync(path.join(FIXTURES, "recordings", name), "utf8")) as { responses: { content: { type: string; text?: string }[] }[] };
  return rec.responses.at(-1)!.content.filter((c) => c.type === "text").map((c) => c.text).join("");
}

describe("citation markers", () => {
  it("extracts triple citations and the not-covered marker with their positions", () => {
    const text = "x [[:A rdfs:subClassOf :B]] y [[not-covered: who owns a pipeline]]";
    const m = extractMarkers(text);
    expect(m.citations).toEqual([{ raw: ":A rdfs:subClassOf :B", start: 2, end: 27 }]);
    expect(m.notCovered).toBe("who owns a pipeline");
  });
});

describe("verifying citations (FR-7, FR-9, AC-7)", () => {
  it("marks the recorded answer's citations stated, inferred and unverified, and flags the answer", () => {
    const answer = verify(recordedText("three-citations.json"));
    expect(answer.citations.map((c) => c.status)).toEqual(["stated", "inferred", "unverified"]);
    expect(answer.flags.unverified).toBe(true);
    expect(answer.flagged).toBe(true);
    expect(answer.citations[0]!.triple).toBe(":Dashboard rdfs:subClassOf :PlatformResource");
    expect(answer.citations[1]!.chain?.rule).toBe("scm-sco");
    expect(answer.citations[0]!.iris).toEqual([":Dashboard", ":PlatformResource"]);
  });

  it("verifies restriction citations by structure and tolerates whitespace", () => {
    const answer = verify("Steps are one of three kinds [[ :PromotionStep  rdfs:subClassOf ( :ACC_to_PRD or :LAB_to_DEV or :DEV_to_ACC ) ]].");
    expect(answer.citations[0]!.status).toBe("stated");
    expect(answer.flagged).toBe(false);
  });

  it("does not guess: a label in place of an IRI is unverified (spec edge case)", () => {
    expect(verify("[[Dashboard rdfs:subClassOf PlatformResource]]").citations[0]!.status).toBe("unverified");
  });

  it("flags an answer without citations and without a not-covered marker", () => {
    const answer = verify("Dashboards are great.");
    expect(answer.flags.noEvidence).toBe(true);
    expect(answer.flagged).toBe(true);
  });

  it("accepts a not-covered answer with no citations (FR-10)", () => {
    const answer = verify("The ontology does not cover Kubernetes. I searched for kubernetes and cluster. [[not-covered: anything about Kubernetes]]");
    expect(answer.citations).toEqual([]);
    expect(answer.notCovered).toBe("anything about Kubernetes");
    expect(answer.flagged).toBe(false);
  });

  it("labels evidence from DRAFT elements unconfirmed", () => {
    const answer = verify("[[:DataProduct rdfs:subClassOf :PlatformResource]] [[:Dashboard rdfs:subClassOf :PlatformResource]]");
    expect(answer.citations.map((c) => c.unconfirmed)).toEqual([true, false]);
  });

  it("labels citations that rest on an inconsistency (FR-18)", () => {
    const zoo = reasonFixture("inconsistent.ttl");
    const answer = verifyAnswer(zoo.ontology, zoo.reasoning, "[[:Tom a :Dog]] [[:Rex a :Dog]]");
    expect(answer.citations.map((c) => [c.status, c.dependsOnInconsistency])).toEqual([["inferred", true], ["stated", false]]);
  });
});
