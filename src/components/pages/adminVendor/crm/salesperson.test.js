import { describe, expect, it } from "vitest";
import { answersText, setupSteps, visitLabel, waitedText } from "./salesperson";

describe("the salesperson screen", () => {
  it("says a visit time as people do", () => {
    expect(visitLabel({ date: "2027-01-10", time: "15:30" })).toMatch(/Sun, 10 Jan at 3:30 pm/i);
    expect(visitLabel(null)).toBe("a time to be agreed");
  });

  it("says how long somebody waited", () => {
    const now = Date.parse("2027-01-01T12:00:00Z");
    expect(waitedText("2027-01-01T11:45:00Z", now)).toBe("15 min");
    expect(waitedText("2027-01-01T09:00:00Z", now)).toBe("3 hours");
    expect(waitedText("2026-12-28T12:00:00Z", now)).toBe("4 days");
  });

  it("puts the answers in one line, and leaves out what is not known", () => {
    expect(answersText({ date: "2027-02-12", guests: 200, style: 2, budget: 500000 })).toBe("12 Feb 2027, 200 guests, Grander, up to ₹5,00,000");
    expect(answersText({ date: null, budget: null })).toBe("Date not fixed");
    expect(answersText(undefined)).toBe("");
  });

  it("lists what is left before it can be switched on", () => {
    const data = { connected: true, webhookReady: true, prices: { canQuote: true, untagged: ["Gold"] } };
    const approved = [{ name: "enquiry_price", needed: true, linked: true, status: "approved" }, { name: "review_request", status: "missing" }];
    const open = (d, t) => setupSteps(d, t).filter((s) => !s.done && !s.optional).map((s) => s.key);
    expect(open(data, approved)).toEqual([]);
    expect(setupSteps(data, approved).find((s) => s.key === "prices").text).toMatch(/Gold/);
    expect(open(data, [{ ...approved[0], status: "waiting" }])).toEqual(["templates"]);
    expect(open({ ...data, connected: false, webhookReady: false }, null)).toEqual(["connect", "replies", "templates"]);
  });
});
