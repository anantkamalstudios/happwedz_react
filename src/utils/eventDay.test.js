import { describe, it, expect } from "vitest";
import { eventDay } from "./eventDay";

describe("eventDay", () => {
  it("keeps the day that was picked", () => {
    expect(eventDay(new Date(2026, 11, 26))).toBe("2026-12-26");
    expect(eventDay(new Date(2027, 0, 5, 0, 0))).toBe("2027-01-05");
  });
  it("is null when no date was picked", () => {
    expect(eventDay("")).toBeNull();
    expect(eventDay(null)).toBeNull();
    expect(eventDay("not a date")).toBeNull();
  });
});
