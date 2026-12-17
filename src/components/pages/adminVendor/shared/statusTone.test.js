import { describe, expect, it } from "vitest";
import { statusLabel, statusTone } from "./statusTone";

describe("statusTone", () => {
  it("gives done states green", () => {
    for (const s of ["booked", "paid", "accepted", "replied", "Responded"]) expect(statusTone(s)).toBe("ok");
  });
  it("gives states that need action amber, including awaiting response", () => {
    for (const s of ["pending", "Awaiting response", "plan_selected", "Plan Selected", "plan-selected"]) {
      expect(statusTone(s)).toBe("warn");
    }
  });
  it("gives declined and failed red", () => {
    for (const s of ["declined", "cancelled", "failed", "overdue", "expired"]) expect(statusTone(s)).toBe("bad");
  });
  it("falls back to grey for unknown or empty", () => {
    expect(statusTone("archived")).toBe("neutral");
    expect(statusTone("something new")).toBe("neutral");
    expect(statusTone(null)).toBe("neutral");
  });
  it("labels status words for people", () => {
    expect(statusLabel("plan_selected")).toBe("Plan selected");
    expect(statusLabel("pending")).toBe("Pending");
    expect(statusLabel("")).toBe("");
  });
});
