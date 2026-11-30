import { describe, expect, it } from "vitest";
import { isOnBorder, isValidRoute, type Box, type Point } from "../../../src/model/index.ts";

const a: Box = { x: 0, y: 0, w: 100, h: 40 };
const b: Box = { x: 200, y: 200, w: 100, h: 40 };

describe("isOnBorder", () => {
  it("accepts points on each side and the corners", () => {
    for (const p of [[50, 0], [50, 40], [0, 20], [100, 20], [0, 0], [100, 40]] as Point[]) {
      expect(isOnBorder(p, a)).toBe(true);
    }
  });

  it("rejects points inside or outside the box", () => {
    for (const p of [[50, 20], [150, 20], [50, -1], [101, 20]] as Point[]) {
      expect(isOnBorder(p, a)).toBe(false);
    }
  });
});

describe("isValidRoute", () => {
  it("accepts an L route from the bottom of a to the left of b", () => {
    expect(isValidRoute([[50, 40], [50, 220], [200, 220]], a, b)).toBe(true);
  });

  it("accepts a Z route", () => {
    expect(isValidRoute([[50, 40], [50, 120], [250, 120], [250, 200]], a, b)).toBe(true);
  });

  it("rejects fewer than two points", () => {
    expect(isValidRoute([[50, 40]], a, b)).toBe(false);
    expect(isValidRoute([], a, b)).toBe(false);
  });

  it("rejects a diagonal segment", () => {
    expect(isValidRoute([[50, 40], [250, 200]], a, b)).toBe(false);
  });

  it("rejects a zero-length segment", () => {
    expect(isValidRoute([[50, 40], [50, 40], [50, 220], [200, 220]], a, b)).toBe(false);
  });

  it("rejects a start that is not on the source border", () => {
    expect(isValidRoute([[50, 30], [50, 220], [200, 220]], a, b)).toBe(false);
  });

  it("rejects an end that is not on the target border", () => {
    expect(isValidRoute([[50, 40], [50, 220], [210, 220]], a, b)).toBe(false);
  });

  it("rejects non-integer or non-finite coordinates", () => {
    expect(isValidRoute([[50, 40], [50, Number.NaN]], a, b)).toBe(false);
  });
});
