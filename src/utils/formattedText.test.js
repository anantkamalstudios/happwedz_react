import { describe, expect, it } from "vitest";
import { parseBlocks, splitBold } from "./formattedText";

describe("parseBlocks", () => {
  it("turns ## and - marks into headings and lists", () => {
    expect(parseBlocks("## PACKAGE PRICING\n\nThree packages.\n\n### 1. Gold\n- Price: ₹3,99,999\n- Guests: 100")).toEqual([
      { type: "heading", level: 2, text: "PACKAGE PRICING" },
      { type: "text", text: "Three packages." },
      { type: "heading", level: 3, text: "1. Gold" },
      { type: "list", items: ["Price: ₹3,99,999", "Guests: 100"] },
    ]);
  });

  it("leaves plain text, its line breaks and numbered lines alone", () => {
    expect(parseBlocks("Line one\r\nLine two\n\n1. First\n2. Second")).toEqual([
      { type: "text", text: "Line one\nLine two" },
      { type: "text", text: "1. First\n2. Second" },
    ]);
    expect(parseBlocks("Rate -5% today, #1 venue")).toEqual([{ type: "text", text: "Rate -5% today, #1 venue" }]);
  });

  it("is empty for nothing", () => {
    expect(parseBlocks(null)).toEqual([]);
    expect(parseBlocks("  \n ")).toEqual([]);
  });
});

describe("splitBold", () => {
  it("finds bold and leaves stray stars", () => {
    expect(splitBold("Pay **50%** now")).toEqual([
      { text: "Pay ", bold: false },
      { text: "50%", bold: true },
      { text: " now", bold: false },
    ]);
    expect(splitBold("2 ** 3")).toEqual([{ text: "2 ** 3", bold: false }]);
  });
});
