import { describe, expect, it } from "vitest";
import { edgeKey, parseEdgeKey } from "../../../src/model/index.ts";

const EX = "http://example.org#";

describe("edgeKey", () => {
  it("joins kind, subject, predicate and object IRIs with spaces", () => {
    expect(edgeKey("some", `${EX}A`, `${EX}p`, `${EX}B`)).toBe(`some ${EX}A ${EX}p ${EX}B`);
  });

  it("separates a domain/range edge from a restriction on the same triple", () => {
    expect(edgeKey("property", `${EX}A`, `${EX}p`, `${EX}B`)).not.toBe(edgeKey("some", `${EX}A`, `${EX}p`, `${EX}B`));
  });

  it("gives a property and its inverse distinct keys", () => {
    expect(edgeKey("property", `${EX}A`, `${EX}p`, `${EX}B`)).not.toBe(edgeKey("property", `${EX}B`, `${EX}pInv`, `${EX}A`));
  });

  it("value keys parse and differ from assertion keys", () => {
    const value = edgeKey("value", `${EX}A`, `${EX}p`, `${EX}B`);
    expect(value).toBe(`value ${EX}A ${EX}p ${EX}B`);
    expect(value).not.toBe(edgeKey("assertion", `${EX}A`, `${EX}p`, `${EX}B`));
    expect(parseEdgeKey(value)).toEqual({ kind: "value", subject: `${EX}A`, predicate: `${EX}p`, object: `${EX}B` });
  });

  it("parses back into its parts", () => {
    const key = edgeKey("subclass", `${EX}A`, "http://www.w3.org/2000/01/rdf-schema#subClassOf", `${EX}B`);
    expect(parseEdgeKey(key)).toEqual({
      kind: "subclass",
      subject: `${EX}A`,
      predicate: "http://www.w3.org/2000/01/rdf-schema#subClassOf",
      object: `${EX}B`,
    });
  });

  it("rejects a malformed key", () => {
    expect(parseEdgeKey("nonsense")).toBeUndefined();
    expect(parseEdgeKey(`bogus ${EX}A ${EX}p ${EX}B`)).toBeUndefined();
  });
});
