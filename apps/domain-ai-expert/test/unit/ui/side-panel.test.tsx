// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/preact";
import { afterEach, describe, expect, it } from "vitest";
import type { CitationDto, ElementView } from "../../../src/api/index.ts";
import { App } from "../../../src/ui/index.ts";
import { answer, fakeClient, usage } from "./fake-client.ts";

afterEach(cleanup);

const text = "LAB is an environment [[:LAB a :Environment]].";
const citations: CitationDto[] = [{ raw: ":LAB a :Environment", start: text.indexOf("[["), end: text.length - 1, status: "stated", triple: ":LAB a :Environment", iris: [], unconfirmed: false, dependsOnInconsistency: false }];
const lab: ElementView = {
  element: ":LAB",
  label: "LAB",
  triples: [
    { triple: ":LAB a :Environment", status: "stated" },
    { triple: ":LAB :partOf :AcmeAnalyticalPlatform", status: "inferred", chain: { triple: ":LAB :partOf :AcmeAnalyticalPlatform", kind: "inferred", rule: "prp-spo1", children: [{ triple: ":LAB :environmentOf :AcmeAnalyticalPlatform", kind: "stated", children: [] }, { triple: ":environmentOf rdfs:subPropertyOf :partOf", kind: "stated", children: [] }] } },
  ],
};

async function show(client: ReturnType<typeof fakeClient>) {
  render(<App client={client} />);
  fireEvent.click(await screen.findByRole("button", { name: "acme-v2.owl.ttl" }));
  fireEvent.input(await screen.findByRole("textbox", { name: /question/i }), { target: { value: "Q" } });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  await screen.findByTestId("usage");
  // Spec 0009: at the default detail level 1 a chip is a marker; its IRIs are clickable once it is opened.
  const chip = screen.queryByTestId("chip");
  if (chip?.tagName === "BUTTON") fireEvent.click(chip);
}

describe("side panel (FR-16, AC-15) and export (FR-20, AC-19)", () => {
  it("lists a clicked IRI's stated and inferred triples", async () => {
    const client = fakeClient({ chats: [[answer(text, { citations }), usage]], elements: { ":LAB": lab } });
    await show(client);
    fireEvent.click(within(screen.getByTestId("chip")).getByRole("button", { name: ":LAB" }));
    const panel = await screen.findByRole("complementary", { name: /element/i });
    expect(client.calls.elements).toEqual([":LAB"]);
    const rows = [...panel.querySelectorAll("li[data-status]")].map((li) => [li.getAttribute("data-status"), li.textContent]);
    expect(rows[0]).toEqual(["stated", expect.stringContaining(":LAB a :Environment")]);
    expect(rows[1]).toEqual(["inferred", expect.stringContaining(":LAB :partOf :AcmeAnalyticalPlatform")]);
  });

  it("does not offer predicates such as 'a' or literals as elements", async () => {
    await show(fakeClient({ chats: [[answer(text, { citations }), usage]] }));
    const names = within(screen.getByTestId("chip"))
      .getAllByRole("button")
      .filter((b) => b.classList.contains("iri"))
      .map((b) => b.textContent);
    expect(names).toEqual([":LAB", ":Environment"]);
  });

  it("offers the conversation as a Markdown download", async () => {
    await show(fakeClient({ chats: [[answer("Hi."), usage]] }));
    const link = screen.getByRole("link", { name: /export/i });
    expect(link.getAttribute("href")).toBe("/api/export");
    expect(link.hasAttribute("download")).toBe(true);
  });
});
