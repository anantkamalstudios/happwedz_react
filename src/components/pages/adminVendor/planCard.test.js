import { describe, expect, it } from "vitest";
import { isUpgradeFrom, planCardState } from "./planCard";

const now = new Date("2026-12-14T10:00:00Z");
const plans = [
  { id: 1, price_inr: 4999, modules: [], allowed_tabs: ["business"] },
  { id: 2, price_inr: 14999, modules: ["crm"], allowed_tabs: ["business", "photos"] },
  { id: 3, price_inr: 29999, modules: ["crm", "instagram"], allowed_tabs: ["business", "photos"] },
  // Premium billed yearly: dearer, but nothing new.
  { id: 4, price_inr: 299999, billing_cycle: "yearly", modules: ["crm", "instagram"], allowed_tabs: ["business", "photos"] },
];

describe("planCardState", () => {
  it("shows the free plan with no end date and offers Upgrade", () => {
    const withFree = [{ id: 0, price_inr: 0, modules: [], allowed_tabs: ["business"] }, ...plans];
    const r = planCardState({ subscription: { isFree: true, planId: 0, planName: "FREE", endsAt: null }, plans: withFree, now });
    expect(r.title).toBe("FREE");
    expect(r.detail).toBe("Free · no end date");
    expect(r.action).toEqual({ label: "Upgrade", tone: "quiet" });
  });

  it("names the plan and when it renews, with no button on the top plan", () => {
    const r = planCardState({
      subscription: { planId: 3, planName: "Premium", endsAt: "2027-12-10T00:00:00Z", onAutopay: true },
      plans,
      now,
    });
    expect(r.title).toBe("Premium");
    expect(r.detail).toBe("Renews 10 Dec 2027");
    expect(r.action).toBe(null);
  });

  it("offers Upgrade on a lower plan", () => {
    const r = planCardState({ subscription: { planId: 1, planName: "Basic", endsAt: "2027-06-01T00:00:00Z" }, plans, now });
    expect(r.detail).toBe("Ends 1 Jun 2027");
    expect(r.action).toEqual({ label: "Upgrade", tone: "quiet" });
  });

  it("offers Renew close to the end when it will not renew by itself", () => {
    const r = planCardState({ subscription: { planId: 3, planName: "Premium", endsAt: "2026-12-20T00:00:00Z" }, plans, now });
    expect(r.action.label).toBe("Renew");
    expect(r.detail).toContain("6 days left");
  });

  it("does not nag about renewing when auto-pay will renew it", () => {
    const r = planCardState({
      subscription: { planId: 3, planName: "Premium", endsAt: "2026-12-20T00:00:00Z", onAutopay: true },
      plans,
      now,
    });
    expect(r.action).toBe(null);
  });

  it("handles a trial, no plan, and an ended plan", () => {
    expect(planCardState({ subscription: { isTrial: true, planName: "Premium", trialEndsAt: "2026-12-20T00:00:00Z" }, now }).title).toBe(
      "Premium · free trial",
    );
    expect(planCardState({ subscription: null, stage: null, now }).action.label).toBe("Choose a plan");
    expect(planCardState({ subscription: null, stage: "expired", now }).action.label).toBe("Renew plan");
  });

  it("does not offer Upgrade on Premium just because a yearly plan costs more", () => {
    const r = planCardState({ subscription: { planId: 3, planName: "Premium", endsAt: "2027-10-05T00:00:00Z" }, plans, now });
    expect(r.detail).toBe("Ends 5 Oct 2027");
    expect(r.action).toBe(null);
  });
});

describe("isUpgradeFrom", () => {
  it("is true only when the other plan unlocks something new", () => {
    expect(isUpgradeFrom(plans[0], plans[1])).toBe(true);
    expect(isUpgradeFrom(plans[2], plans[3])).toBe(false);
    expect(isUpgradeFrom(plans[2], plans[0])).toBe(false);
    expect(isUpgradeFrom(plans[2], plans[2])).toBe(false);
  });

  it("reads modules stored as a JSON string and ignores the trial plan", () => {
    const basic = { id: 1, modules: "[]", allowed_tabs: '["business"]' };
    expect(isUpgradeFrom(basic, { id: 2, modules: '["crm"]' })).toBe(true);
    expect(isUpgradeFrom(basic, { id: 9, modules: ["crm"], is_default_trial: true })).toBe(false);
  });

  it("falls back to price per day when no plan lists what it unlocks", () => {
    const monthly = { id: 1, price_inr: 1000, duration_days: 30 };
    expect(isUpgradeFrom(monthly, { id: 2, price_inr: 10000, duration_days: 365 })).toBe(false);
    expect(isUpgradeFrom(monthly, { id: 3, price_inr: 3000, duration_days: 30 })).toBe(true);
  });
});

describe("a plan that could not be read", () => {
  it("is never called 'No plan yet' and offers nothing to buy", () => {
    for (const state of [{ loading: true }, { failed: true }]) {
      const card = planCardState({ subscription: null, stage: null, ...state });
      expect(card.title).not.toContain("No plan");
      expect(card.action).toBeNull();
    }
    expect(planCardState({ subscription: null, stage: null }).title).toBe("No plan yet");
  });
});
