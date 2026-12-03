// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { CitationDto } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

const text = "A Dashboard is a resource [[:Dashboard rdfs:subClassOf :PlatformResource]]. LAB→DEV is a step [[:LAB_to_DEV rdfs:subClassOf :ProcessStep]]. Odd [[:Dashboard rdfs:subClassOf :Environment]].";
const span = (raw: string) => ({ start: text.indexOf(`[[${raw}]]`), end: text.indexOf(`[[${raw}]]`) + raw.length + 4 });
const chain = { triple: ":LAB_to_DEV rdfs:subClassOf :ProcessStep", kind: "inferred" as const, rule: "scm-sco", children: [{ triple: ":LAB_to_DEV rdfs:subClassOf :PromotionStep", kind: "stated" as const, children: [] }, { triple: ":PromotionStep rdfs:subClassOf :ProcessStep", kind: "stated" as const, children: [] }] };
const citations: CitationDto[] = [
  { raw: ":Dashboard rdfs:subClassOf :PlatformResource", ...span(":Dashboard rdfs:subClassOf :PlatformResource"), status: "stated", triple: ":Dashboard rdfs:subClassOf :PlatformResource", iris: [], unconfirmed: true, dependsOnInconsistency: false },
  { raw: ":LAB_to_DEV rdfs:subClassOf :ProcessStep", ...span(":LAB_to_DEV rdfs:subClassOf :ProcessStep"), status: "inferred", triple: ":LAB_to_DEV rdfs:subClassOf :ProcessStep", iris: [], chain, unconfirmed: false, dependsOnInconsistency: true },
  { raw: ":Dashboard rdfs:subClassOf :Environment", ...span(":Dashboard rdfs:subClassOf :Environment"), status: "unverified", iris: [], unconfirmed: false, dependsOnInconsistency: false },
];
const verdicts = [{ overall: "Partly" as const, parts: [{ text: ":LAB_to_DEV a :ProcessStep", verdict: "True" as const, basis: [":LAB_to_DEV rdfs:subClassOf :ProcessStep"] }, { text: ":DEV_to_PRD a :PromotionStep", verdict: "False" as const, basis: [], note: "covering axiom" }] }];

/** Opens every chip in full (spec 0009: chips show as a marker at the default detail level 1). */
function openChips() {
  screen.getAllByTestId("chip").forEach((_, i) => {
    const chip = screen.getAllByTestId("chip")[i]!;
    if (chip.tagName === "BUTTON") fireEvent.click(chip);
  });
  return screen.getAllByTestId("chip");
}

async function show(extra = {}) {
  render(<App client={fakeClient({ chats: [[answer(text, { citations, flags: { unverified: true, noEvidence: false }, flagged: true, ...extra }), usage]] })} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByTestId("usage");
}

describe("citation chips (FR-7, FR-8, FR-9, FR-11, AC-7, AC-8)", () => {
  it("marks stated, inferred and unverified citations, unconfirmed ones, and flags the answer", async () => {
    await show();
    const chips = openChips();
    expect(chips.map((c) => c.dataset.status)).toEqual(["stated", "inferred", "unverified"]);
    expect(chips[0]!.textContent).toMatch(/unconfirmed/i);
    expect(chips[1]!.textContent).toMatch(/depends on the inconsistency/i);
    expect(screen.getByRole("alert").textContent).toMatch(/contains unverified evidence/i);
    expect(screen.getByTestId("turn").textContent).not.toContain("[[");
  });

  it("expands an inferred citation's chain down to the stated triples, naming the rule (AC-8)", async () => {
    await show();
    const inferred = openChips()[1]!;
    fireEvent.click(inferred.querySelector("summary")!);
    const tree = inferred.querySelector("[data-testid=chain]")!;
    expect(tree.textContent).toContain("scm-sco");
    expect(tree.textContent).toContain(":LAB_to_DEV rdfs:subClassOf :PromotionStep");
    expect(tree.textContent).toContain(":PromotionStep rdfs:subClassOf :ProcessStep");
  });

  it("shows the verdict table with the overall verdict (FR-11)", async () => {
    await show({ verdicts });
    const table = screen.getByRole("table", { name: /verdict/i });
    expect(table.textContent).toContain("Partly");
    expect(table.textContent).toContain(":DEV_to_PRD a :PromotionStep");
    expect(table.textContent).toContain("False");
    expect(table.textContent).toContain("covering axiom");
  });

  it("shows the not-covered marker as a notice, not as text", async () => {
    render(<App client={fakeClient({ chats: [[answer("I looked. [[not-covered: pricing]]", { notCovered: "pricing", searches: [["price"]] }), usage]] })} />);
    fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
    fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    await screen.findByTestId("usage");
    const turn = screen.getByTestId("turn");
    expect(turn.textContent).not.toContain("[[");
    expect(turn.textContent).toMatch(/not covered by the ontology: pricing/i);
  });
});
