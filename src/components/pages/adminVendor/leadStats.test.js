import { describe, expect, it } from "vitest";
import { leadStats } from "./leadStats";

const now = new Date(2026, 11, 17, 12); // 17 Dec 2026, local time

describe("leadStats", () => {
  it("counts only leads received this calendar month", () => {
    const rows = [
      { createdAt: new Date(2026, 11, 1, 9).toISOString(), status: "pending" },
      { created_at: new Date(2026, 11, 16).toISOString(), status: "replied" },
      { createdAt: new Date(2026, 10, 30).toISOString(), status: "booked" },
      { createdAt: new Date(2025, 11, 10).toISOString(), status: "pending" },
      { eventDate: new Date(2026, 11, 20).toISOString() }, // no received date
    ];
    const s = leadStats(rows, now);
    expect(s.total).toBe(5);
    expect(s.thisMonth).toBe(2);
  });

  it("treats a missing status as pending and rates the rest as answered", () => {
    const s = leadStats([{ status: "pending" }, {}, { status: "replied" }, { status: "declined" }], now);
    expect(s.pending).toBe(2);
    expect(s.responseRate).toBe(50);
  });

  it("is all zero with no leads", () => {
    expect(leadStats([], now)).toEqual({ total: 0, pending: 0, thisMonth: 0, responseRate: 0 });
    expect(leadStats(null, now).total).toBe(0);
  });
});
