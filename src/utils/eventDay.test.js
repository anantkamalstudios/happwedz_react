import { describe, it, expect } from "vitest";
import { eventDay, upcomingDays } from "./eventDay";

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

describe("upcomingDays", () => {
  const today = "2026-12-28";
  it("drops past dates, keeps today, sorts and removes doubles", () => {
    const slots = [{ date: "2027-01-10" }, { date: "2026-09-04" }, "2026-12-28T00:00:00.000Z", "2027-01-10", { date: "2027-01-02" }];
    expect(upcomingDays(slots, today)).toEqual(["2026-12-28", "2027-01-02", "2027-01-10"]);
  });
  it("is empty when every date has passed or nothing is saved", () => {
    expect(upcomingDays([{ date: "2026-10-31" }], today)).toEqual([]);
    expect(upcomingDays(undefined, today)).toEqual([]);
    expect(upcomingDays([null, {}, ""], today)).toEqual([]);
  });
});
