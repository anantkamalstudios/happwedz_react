import { describe, it, expect } from "vitest";
import { percentOff } from "./percentOff";

describe("percentOff", () => {
  it("is a percentage of the original price", () => {
    expect(percentOff(900, 1000)).toBe(10);
    expect(percentOff(250, 300)).toBe(16);
    expect(percentOff(1600, 2000)).toBe(20);
    expect(percentOff(999.99, 1500)).toBe(33);
  });
  it("says nothing for a saving under 1% or no saving", () => {
    expect(percentOff(199.99, 200)).toBe(0);
    expect(percentOff(2000, 2000)).toBe(0);
    expect(percentOff(300, 200)).toBe(0);
    expect(percentOff(100, undefined)).toBe(0);
  });
});
