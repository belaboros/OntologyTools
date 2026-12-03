// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { AnswerEvent, CitationDto } from "../../../src/api/index.ts";
import { Answer } from "../../../src/ui/components/Answer.tsx";
import { DetailContext } from "../../../src/ui/detail.ts";
import type { DetailLevel } from "../../../src/ui/settings.ts";

afterEach(cleanup);

const text = "A [[:Dashboard rdfs:subClassOf :PlatformResource]]. B [[:LAB_to_DEV rdfs:subClassOf :ProcessStep]]. C [[:Dashboard rdfs:subClassOf :Environment]].";
const span = (raw: string) => ({ start: text.indexOf(`[[${raw}]]`), end: text.indexOf(`[[${raw}]]`) + raw.length + 4 });
const chain = { triple: ":LAB_to_DEV rdfs:subClassOf :ProcessStep", kind: "inferred" as const, rule: "scm-sco", children: [{ triple: ":LAB_to_DEV rdfs:subClassOf :PromotionStep", kind: "stated" as const, children: [] }] };
const triples = [":Dashboard rdfs:subClassOf :PlatformResource", ":LAB_to_DEV rdfs:subClassOf :ProcessStep", ":Dashboard rdfs:subClassOf :Environment"];
const citations: CitationDto[] = [
  { raw: triples[0]!, ...span(triples[0]!), status: "stated", triple: triples[0]!, iris: [], unconfirmed: true, dependsOnInconsistency: false },
  { raw: triples[1]!, ...span(triples[1]!), status: "inferred", triple: triples[1]!, iris: [], chain, unconfirmed: false, dependsOnInconsistency: true },
  { raw: triples[2]!, ...span(triples[2]!), status: "unverified", iris: [], unconfirmed: false, dependsOnInconsistency: false },
];
const answer: AnswerEvent = { type: "answer", text, citations, flags: { unverified: true, noEvidence: false }, flagged: true, verdicts: [], searches: [], capReached: false };

const view = (level: DetailLevel, generation = 0) => (
  <DetailContext.Provider value={{ level, generation }}>
    <Answer answer={answer} onElement={() => undefined} />
  </DetailContext.Provider>
);
const chips = () => screen.getAllByTestId("chip");

describe("citation detail levels (spec 0009, FR-3–FR-7)", () => {
  it("level 1: marker only", () => {
    render(view(1));
    expect(chips().map((c) => c.dataset.status)).toEqual(["stated", "inferred", "unverified"]);
    for (const c of chips()) {
      expect(c.classList.contains(c.dataset.status!)).toBe(true);
      expect(c.textContent).toMatch(/^▸/);
      expect(c.textContent).not.toContain(":Dashboard");
      expect(c.textContent).not.toMatch(/stated|inferred|unverified/);
    }
  });

  it("level 2: one-line triple, no status or badges", () => {
    render(view(2));
    chips().forEach((c, i) => {
      expect(c.querySelector(".chip-triple")?.textContent).toBe(triples[i]);
      expect(c.textContent).not.toMatch(/stated|inferred|unverified|unconfirmed|depends on/);
    });
  });

  it("level 3: triple, status, badges, chain behind a toggle", () => {
    render(view(3));
    const [stated, inferred, unverified] = chips();
    expect(stated!.textContent).toContain(triples[0]);
    expect(stated!.textContent).toContain("stated");
    expect(stated!.textContent).toContain("unconfirmed");
    expect(inferred!.textContent).toContain("depends on the inconsistency");
    expect(unverified!.textContent).toContain("unverified");
    const details = inferred!.querySelector("details")!;
    expect(details.open).toBe(false);
    fireEvent.click(details.querySelector("summary")!);
    expect(details.open).toBe(true);
    expect(details.textContent).toContain("scm-sco");
  });

  it("a click opens one chip in full and a second click folds it; a level change resets every chip", () => {
    const { rerender } = render(view(1));
    fireEvent.click(chips()[0]!);
    expect(chips()[0]!.textContent).toContain("stated");
    expect(chips()[1]!.textContent).not.toContain("inferred");
    fireEvent.click(screen.getByRole("button", { name: /fold citation/i }));
    expect(chips()[0]!.textContent).not.toContain("stated");
    fireEvent.click(chips()[2]!);
    expect(chips()[2]!.textContent).toContain("unverified");
    rerender(view(2, 1));
    chips().forEach((c, i) => expect(c.querySelector(".chip-triple")?.textContent).toBe(triples[i]));
    expect(chips()[2]!.textContent).not.toContain("unverified");
  });

  it("unconfirmed and inconsistency-dependent citations carry ⚠ with a naming tooltip at levels 1, 2 and 3", () => {
    for (const level of [1, 2, 3] as const) {
      const { unmount } = render(view(level));
      const [stated, inferred, unverified] = chips();
      expect(stated!.querySelector(".warn-mark")?.getAttribute("title")).toMatch(/unconfirmed/);
      expect(inferred!.querySelector(".warn-mark")?.getAttribute("title")).toMatch(/depends on the inconsistency/);
      expect(unverified!.querySelector(".warn-mark")).toBeNull();
      expect(stated!.textContent).toContain("⚠");
      unmount();
    }
  });

  it("level-1 chips have an accessible name with triple and status, and the triple as title", () => {
    render(view(1));
    for (const [i, status] of (["stated", "inferred", "unverified"] as const).entries()) {
      const chip = screen.getByRole("button", { name: (n) => n.startsWith(`${status} citation: ${triples[i]}`) });
      expect(chip.getAttribute("title")).toBe(triples[i]);
    }
    expect(screen.getByRole("button", { name: /stated citation.*unconfirmed/ })).toBeTruthy();
  });
});
