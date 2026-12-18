import { describe, expect, it } from "vitest";
import { unfilledBlanks, unfilledMessage } from "./crmFormat";

const BODY = "Hi {{1}}, your booking for {{2}} is confirmed. Total {{3}}.";

describe("unfilledBlanks", () => {
  it("lists every blank of a known template that is still empty", () => {
    expect(unfilledBlanks(BODY, 3, {})).toEqual([1, 2, 3]);
    expect(unfilledBlanks(BODY, 3, { 1: "Asha" })).toEqual([2, 3]);
  });

  it("is empty once every blank is filled", () => {
    expect(unfilledBlanks(BODY, 3, { 1: "Asha", 2: "12 Feb", 3: "₹50,000" })).toEqual([]);
  });

  it("does not count spaces, or the {{n}} itself, as filled", () => {
    expect(unfilledBlanks(BODY, 3, { 1: "  ", 2: "{{2}}", 3: "x" })).toEqual([1, 2]);
  });

  it("counts {name} as filled", () => {
    expect(unfilledBlanks(BODY, 3, { 1: "{name}", 2: "12 Feb", 3: "x" })).toEqual([]);
  });

  it("reads the blanks from the wording even when the count is missing", () => {
    expect(unfilledBlanks(BODY, 0, { 1: "Asha" })).toEqual([2, 3]);
  });

  it("uses the count when the wording is unknown", () => {
    expect(unfilledBlanks(null, 2, { 1: "Asha" })).toEqual([2]);
  });

  it("with nothing known, only refuses gaps below the last value", () => {
    expect(unfilledBlanks(null, 0, {})).toEqual([]);
    expect(unfilledBlanks(null, 0, { 1: "Asha", 2: "", 3: "" })).toEqual([]);
    expect(unfilledBlanks(null, 0, { 1: "Asha", 3: "12 Feb" })).toEqual([2]);
  });
});

describe("unfilledMessage", () => {
  it("names the blanks in plain words", () => {
    expect(unfilledMessage([])).toBe("");
    expect(unfilledMessage([2])).toBe("Fill in {{2}} to send.");
    expect(unfilledMessage([1, 2, 3])).toBe("Fill in {{1}}, {{2}} and {{3}} to send.");
  });
});
