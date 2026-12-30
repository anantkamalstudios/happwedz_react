import { describe, it, expect } from "vitest";
import { currentSection } from "./currentSection";

const at = (about, menus, reviews) => [
  { id: "about", top: about },
  { id: "reviews", top: reviews },
  { id: "menus", top: menus },
];

describe("currentSection", () => {
  it("is the last section that has reached the line", () => {
    expect(currentSection(at(130, 900, 2000), 164)).toBe("about");
    expect(currentSection(at(-700, 150, 1200), 164)).toBe("menus");
    expect(currentSection(at(-3000, -2000, -900), 164)).toBe("reviews");
  });
  it("is nothing above the first section", () => {
    expect(currentSection(at(500, 900, 2000), 164)).toBe("");
    expect(currentSection([], 164)).toBe("");
  });
});
