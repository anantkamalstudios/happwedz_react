import { describe, it, expect, vi } from "vitest";
import React from "react";

// Reads the Redux store; the cards here are rendered without one.
vi.mock("../../../../hooks/useLocalCurrency", () => ({
  default: () => ({ approx: () => null }),
}));
import { renderToStaticMarkup } from "react-dom/server";
import PlanCards from "./PlanCards";

const plans = [
  { id: 1, name: "Free", price_inr: 0, billing_cycle: "yearly" },
  { id: 2, name: "Gold", price_inr: 9999, billing_cycle: "yearly" },
  { id: 3, name: "Premium", price_inr: 19999, billing_cycle: "yearly" },
];

const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();

// The text of Gold's card (the vendor's current plan in every case below).
const goldCard = (sub, extra = {}) => {
  const html = renderToStaticMarkup(
    <PlanCards plans={plans} currentPlanId={sub ? sub.planId : null} currentSubscription={sub} {...extra} />
  );
  const start = html.indexOf(">Gold<");
  return html.slice(start, html.indexOf(">Premium<"));
};

describe("current plan card", () => {
  it("lets a paid vendor without auto-pay renew, after the current end date", () => {
    const card = goldCard({ planId: 2, endsAt: inDays(10), onAutopay: false });
    expect(card).toContain("Renew this plan");
    expect(card).toContain("starts on");
    expect(card).not.toMatch(/<button[^>]*disabled[^>]*>Renew this plan/);
  });

  it("lets a trial vendor keep the plan, starting today", () => {
    const card = goldCard({ planId: 2, endsAt: inDays(5), isTrial: true, onAutopay: false });
    expect(card).toContain("Keep this plan");
    expect(card).toContain("replaces your free trial");
  });

  it("does not offer a second payment while auto-pay renews the plan", () => {
    const card = goldCard({ planId: 2, endsAt: inDays(5), onAutopay: true });
    expect(card).not.toContain("Renew this plan");
    expect(card).toContain("Renews automatically");
  });

  it("still respects verification", () => {
    const card = goldCard({ planId: 2, endsAt: inDays(5) }, { canPurchase: false });
    expect(card).toMatch(/<button[^>]*disabled[^>]*>Renew this plan/);
  });

  it("leaves other plans as before", () => {
    const html = renderToStaticMarkup(
      <PlanCards plans={plans} currentPlanId={2} currentSubscription={{ planId: 2, endsAt: inDays(5) }} />
    );
    expect(html).toContain("Choose plan");
    expect(html).toContain("Included free");
  });

  it("works with no subscription passed (old callers)", () => {
    const html = renderToStaticMarkup(<PlanCards plans={plans} currentPlanId={2} />);
    expect(html).toContain("Your current plan");
  });
});
