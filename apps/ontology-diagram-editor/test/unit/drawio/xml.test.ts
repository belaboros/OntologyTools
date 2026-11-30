// @vitest-environment jsdom
// Spec 0003 T4: the graph-model XML writer (FR-9 format; edge cases "special characters",
// "multi-line labels"). Values come back exactly through an XML parser.
import { describe, expect, it } from "vitest";
import { labelText, writeXml, type XmlElement } from "../../../src/drawio/xml.ts";

const parse = (text: string) => new DOMParser().parseFromString(text, "application/xml");

describe("graph-model XML writer", () => {
  const model: XmlElement = {
    tag: "mxGraphModel",
    children: [{ tag: "root", children: [{ tag: "object", attrs: [["id", "n1"], ["label", 'A <b> & "c" é'], ["kind", "class"]] }] }],
  };

  it("writes a bare <mxGraphModel> with elements and attributes in the given order", () => {
    const text = writeXml(model);
    expect(text.startsWith("<mxGraphModel>")).toBe(true);
    expect(text).toBe('<mxGraphModel><root><object id="n1" label="A &lt;b&gt; &amp; &quot;c&quot; é" kind="class"/></root></mxGraphModel>');
  });

  it("special characters round-trip through an XML parser as the same text", () => {
    const doc = parse(writeXml(model));
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.querySelector("object")?.getAttribute("label")).toBe('A <b> & "c" é');
  });

  it("tabs and carriage returns are kept as character references; other control characters are dropped", () => {
    const text = writeXml({ tag: "a", attrs: [["v", "x\ty\rz\u0001!"]] });
    expect(text).toBe('<a v="x&#9;y&#13;z!"/>');
    expect(parse(text).documentElement.getAttribute("v")).toBe("x\ty\rz!");
  });

  it("a label's line breaks become spaces, as the editor draws one line", () => {
    expect(labelText("Team\nsecond\r\nline")).toBe("Team second line");
    expect(parse(writeXml({ tag: "a", attrs: [["label", labelText("a\nb")]] })).documentElement.getAttribute("label")).toBe("a b");
  });
});
