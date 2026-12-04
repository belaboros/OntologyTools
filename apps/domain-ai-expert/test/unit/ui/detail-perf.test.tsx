// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { AnswerEvent, CitationDto } from "../../../src/api/index.ts";
import { Answer } from "../../../src/ui/components/Answer.tsx";
import { DetailContext } from "../../../src/ui/detail.ts";
import type { DetailLevel } from "../../../src/ui/settings.ts";
import { budget } from "../../support/perf-budget.ts";

afterEach(cleanup);

const STATUSES = ["stated", "inferred", "unverified"] as const;

/** An answer of Markdown with a heading, a list and a table, citing ten triples. */
function recorded(n: number): AnswerEvent {
  let text = `## Answer ${n}\n\nSome **context** for the question.\n\n`;
  const citations: CitationDto[] = [];
  for (let i = 0; i < 10; i++) {
    const triple = `:Thing${n}_${i} rdfs:subClassOf :Parent${i}`;
    const line = i < 5 ? `- Item ${i} is a parent ` : `| row ${i} `;
    if (i === 5) text += "\n| Claim |\n|---|\n";
    text += line;
    const start = text.length;
    text += `[[${triple}]]${i < 5 ? "\n" : " |\n"}`;
    const status = STATUSES[i % 3]!;
    citations.push({ raw: triple, start, end: start + triple.length + 4, status, ...(status === "unverified" ? {} : { triple }), iris: [], unconfirmed: i === 1, dependsOnInconsistency: false });
  }
  return { type: "answer", text, citations, flags: { unverified: true, noEvidence: false }, flagged: true, verdicts: [], searches: [], capReached: false };
}

const answers = Array.from({ length: 20 }, (_, n) => recorded(n));
const noop = () => undefined;

function Conversation({ level, generation }: { level: DetailLevel; generation: number }) {
  return (
    <DetailContext.Provider value={{ level, generation }}>
      {answers.map((a, i) => (
        <Answer key={i} answer={a} onElement={noop} />
      ))}
    </DetailContext.Provider>
  );
}

describe("detail level performance (spec 0009, AC-21)", () => {
  it("changing the detail level re-renders 20 answers with 200 citations in under 100 ms", () => {
    const { rerender } = render(<Conversation level={1} generation={0} />);
    expect(screen.getAllByTestId("chip")).toHaveLength(200);
    rerender(<Conversation level={2} generation={1} />); // warm-up
    const times: number[] = [];
    for (const [g, level] of ([3, 1, 2] as const).entries()) {
      const t0 = performance.now();
      act(() => rerender(<Conversation level={level} generation={g + 2} />));
      times.push(performance.now() - t0);
    }
    expect(screen.getAllByTestId("chip")[0]!.querySelector(".chip-triple")).toBeTruthy();
    expect(Math.max(...times)).toBeLessThan(budget(100)); // ×PERF_BUDGET_FACTOR in CI (ADR-1023)
  });
});
