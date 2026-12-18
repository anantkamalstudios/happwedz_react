import React, { useState } from "react";
import { FiCheck, FiX, FiArrowRight } from "react-icons/fi";
import CenteredModal from "../../../ui/CenteredModal";
import STOREFRONT_TAB_GUIDE from "./storefrontTabGuide";
import useLocalCurrency from "../../../../hooks/useLocalCurrency";

/**
 * The plan grid, shared by the full Upgrade page and the picker modal.
 *
 * Restrained on purpose: white cards on a soft neutral ground, one pink accent reserved
 * for the buttons and the recommended card's edge. The previous design flooded the page
 * with orange gradients, which read as a template rather than a product.
 */

const PINK = "#c2185b";
const PINK_SOFT = "#fce7f0";
const INK = "#1d1117";
const MUTED = "#6f5c66";
const LINE = "#e9e1e5";

const formatPrice = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
};

const cycleNoun = (cycle) => (cycle === "monthly" ? "month" : "year");

/**
 * The line under "Choose your plan".
 *
 * Claiming every plan unlocks the whole storefront stops being true the moment an admin
 * unticks a section, and the cards below would then contradict the heading. Shared by
 * the Upgrade page and the picker modal so the two can never disagree.
 */
const planSubtitle = (plans = [], storefrontTabs = []) => {
  const sellable = storefrontTabs.filter((t) => t.id !== "business");

  // No tab list (an older API, or a failed load) — say nothing we cannot stand behind.
  if (!sellable.length || !plans.length) {
    return "Your listing stays live either way.";
  }

  const allUnlockEverything = plans.every(
    (p) =>
      (p.allowed_tabs || []).filter((id) => id !== "business").length >=
      sellable.length
  );

  return allUnlockEverything
    ? "Every plan unlocks your full storefront. Your listing stays live either way."
    : "Each plan unlocks a different set of storefront sections. Your listing stays live either way.";
};

/** Per-month equivalent, so a yearly price can be compared honestly against monthly. */
const monthlyEquivalent = (plan) => {
  if (plan.billing_cycle !== "yearly") return null;
  const n = Number(plan.price_inr);
  if (!Number.isFinite(n) || n <= 0) return null;
  return formatPrice(Math.round(n / 12));
};

const styles = `
.hw-plans { --hw-pink:${PINK}; --hw-line:${LINE}; --hw-ink:${INK}; --hw-muted:${MUTED}; }
.hw-cycle {
  display:inline-flex; padding:4px; gap:4px; border-radius:999px;
  background:#f2eef0; border:1px solid var(--hw-line);
}
.hw-cycle button {
  border:0; background:transparent; border-radius:999px; cursor:pointer;
  padding:8px 22px; font-size:.9rem; font-weight:600; color:var(--hw-muted);
  transition:background .18s ease, color .18s ease, box-shadow .18s ease;
}
.hw-cycle button[aria-selected="true"] {
  background:#fff; color:var(--hw-ink);
  box-shadow:0 1px 2px rgba(29,17,23,.08), 0 4px 12px -8px rgba(29,17,23,.28);
}
.hw-cycle button:focus-visible { outline:2px solid var(--hw-pink); outline-offset:2px; }

/* All cards in a row are the same height, so their buttons line up. */
.hw-plans .row { align-items:stretch; }
.hw-card {
  position:relative; display:flex; flex-direction:column; height:100%;
  background:#fff; border:1px solid var(--hw-line); border-radius:14px; padding:26px 24px 24px;
  transition:border-color .2s ease, box-shadow .2s ease, transform .2s ease;
}
.hw-card:hover { border-color:#d9ccd3; box-shadow:0 10px 30px -18px rgba(29,17,23,.35); transform:translateY(-2px); }
.hw-card--featured { border-color:var(--hw-pink); box-shadow:0 12px 34px -20px rgba(194,24,91,.5); }
.hw-card--current { border-color:#c8d9cc; background:#fbfdfb; }

.hw-ribbon {
  position:absolute; top:-11px; left:50%; transform:translateX(-50%);
  background:var(--hw-pink); color:#fff;
  font-size:.68rem; font-weight:700; letter-spacing:.09em; text-transform:uppercase;
  padding:4px 11px; border-radius:999px;
}
.hw-eyebrow {
  font-size:.72rem; font-weight:700; letter-spacing:.1em; text-transform:uppercase; color:var(--hw-muted);
}
.hw-price { font-size:2.3rem; font-weight:700; color:var(--hw-ink); line-height:1.05; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
.hw-per { font-size:.92rem; font-weight:500; color:var(--hw-muted); }
/* Sits directly under the price, because it qualifies the price. Quiet
   enough not to compete with it, legible enough to count as disclosure. */
.hw-gst-note { font-size:.78rem; font-weight:500; color:var(--hw-muted); margin-top:.15rem; }
.hw-desc { font-size:.9rem; color:var(--hw-muted); line-height:1.55; margin:12px 0 0; }
.hw-rule { height:1px; background:var(--hw-line); margin:20px 0 18px; }
.hw-feat { display:flex; gap:9px; align-items:flex-start; font-size:.88rem; color:#3b2c34; line-height:1.45; margin-bottom:8px; }
.hw-more {
  background:none; border:0; padding:0; margin:2px 0 0 27px;
  font-size:.8rem; font-weight:600; color:var(--hw-pink); cursor:pointer;
}
.hw-more:hover { text-decoration:underline; }
.hw-tick {
  flex:0 0 18px; width:18px; height:18px; border-radius:50%; background:${PINK_SOFT}; color:var(--hw-pink);
  display:inline-flex; align-items:center; justify-content:center; margin-top:1px;
}
.hw-trial-note {
  font-size:.72rem; line-height:1.45; color:var(--hw-muted); text-align:center; margin:0 0 10px;
}
.hw-btn {
  margin-top:auto; width:100%; border-radius:9px; padding:12px 18px; font-weight:600; font-size:.95rem;
  border:1px solid var(--hw-pink); cursor:pointer; transition:background .18s ease, color .18s ease, opacity .18s ease;
}
.hw-btn--solid { background:var(--hw-pink); color:#fff; }
.hw-btn--solid:hover:not(:disabled) { background:#a8154e; }
.hw-btn--ghost { background:#fff; color:var(--hw-pink); }
.hw-btn--ghost:hover:not(:disabled) { background:${PINK_SOFT}; }
.hw-btn:disabled { opacity:.55; cursor:not-allowed; }
.hw-btn--done { background:#eef4ef; color:#2f6b41; border-color:#cfe2d5; }
.hw-know-more {
  display:inline-flex; align-items:center; gap:5px; margin-top:8px; padding:0;
  background:none; border:0; color:var(--hw-pink); font-size:.82rem; font-weight:600; cursor:pointer;
  text-decoration:underline; text-underline-offset:3px; text-decoration-color:rgba(194,24,91,.35);
}
.hw-know-more:hover { text-decoration-color:currentColor; }
.hw-guide { display:flex; flex-direction:column; flex:1 1 auto; min-height:0; color:var(--hw-ink); }
.hw-guide__head {
  display:flex; align-items:flex-start; justify-content:space-between; gap:12px;
  padding:20px 22px 14px; border-bottom:1px solid var(--hw-line); flex:0 0 auto;
}
.hw-guide__title { margin:4px 0 2px; font-size:1.2rem; font-weight:700; color:var(--hw-ink); }
.hw-guide__sub { margin:0; font-size:.85rem; color:var(--hw-muted); }
.hw-guide__close {
  flex:0 0 auto; width:32px; height:32px; border-radius:8px; border:0; background:transparent;
  color:var(--hw-muted); display:inline-flex; align-items:center; justify-content:center; cursor:pointer;
}
.hw-guide__close:hover { background:#f6f1f3; color:var(--hw-ink); }
.hw-guide__body { flex:1 1 auto; min-height:0; overflow-y:auto; padding:6px 22px; }
.hw-guide__item { display:flex; gap:12px; align-items:flex-start; padding:12px 0; border-bottom:1px solid #f3edf0; }
.hw-guide__item:last-child { border-bottom:0; }
.hw-guide__name { font-weight:600; font-size:.92rem; color:var(--hw-ink); }
.hw-guide__desc { font-size:.84rem; line-height:1.5; color:var(--hw-muted); margin-top:2px; }
.hw-guide__foot {
  flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding:14px 22px; border-top:1px solid var(--hw-line); background:#fcfafb;
  font-size:.78rem; line-height:1.45; color:var(--hw-muted);
}
.hw-guide__done {
  flex:0 0 auto; border:1px solid var(--hw-line); background:#fff; color:var(--hw-ink);
  font-weight:600; font-size:.85rem; border-radius:8px; padding:8px 16px; cursor:pointer;
}
.hw-guide__done:hover { border-color:#d6c8ce; }
@media (max-width:520px) { .hw-guide__foot { flex-direction:column; align-items:stretch; } }
@media (prefers-reduced-motion: reduce) { .hw-card, .hw-btn, .hw-cycle button { transition:none; } }
`;

// Admins often type their own numbering or dashes ("1. ", "- "). The ✓ marks
// already number the list, so the prefix is dropped rather than shown twice.
const cleanPoint = (text) => String(text ?? "").replace(/^\s*(?:\d+[.)]|[-–—•*])\s+/, "").trim();

// Enough to sell the plan without one long card stretching every other card.
const VISIBLE_POINTS = 5;

const PlanPoints = ({ points }) => {
  const [showAll, setShowAll] = useState(false);
  const cleaned = (points || []).map(cleanPoint).filter(Boolean);
  if (!cleaned.length) return null;

  const shown = showAll ? cleaned : cleaned.slice(0, VISIBLE_POINTS);
  return (
    <div className="mb-3">
      {shown.map((point, index) => (
        <div className="hw-feat" key={index}>
          <span className="hw-tick" aria-hidden="true">
            <FiCheck size={11} strokeWidth={3} />
          </span>
          <span>{point}</span>
        </div>
      ))}
      {cleaned.length > VISIBLE_POINTS && (
        <button type="button" className="hw-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show less" : `+${cleaned.length - VISIBLE_POINTS} more`}
        </button>
      )}
    </div>
  );
};

const PlanCards = ({
  plans = [],
  cycle,
  onCycleChange,
  showCycleTabs = false,
  onChoose,
  processing = false,
  processingLabel = "",
  processingPlanId = null,
  currentPlanId = null,
  // access.subscription: lets the current plan's card offer a renewal.
  currentSubscription = null,
  canPurchase = true,
  disabledReason = "",
  storefrontTabs = [],
  // { inclusive, rate }. Defaults to saying nothing: a price must not claim
  // to include tax before the business is registered to collect any.
  gst = { inclusive: false, rate: null },
}) => {
  // Vendors abroad also see an approximate price in their own currency.
  const { approx } = useLocalCurrency();

  // Business details is granted to everyone, so it is not something a plan sells.
  const sellableTabCount = storefrontTabs.filter((t) => t.id !== "business").length;

  // In the storefront's own order, so the modal reads like the sidebar the vendor
  // will actually see once they are on the plan.
  const unlockedTabs = (plan) =>
    storefrontTabs.filter(
      (t) => t.id !== "business" && (plan.allowed_tabs || []).includes(t.id)
    );

  /**
   * How the vendor's own plan card can be bought again, or null when it cannot.
   *
   * Not for a free plan (nothing to buy), and not while auto-pay is on for a paid
   * plan: the mandate already renews it, and a manual purchase would stop the
   * mandate. A trial is offered as "keep this plan", starting today.
   */
  const renewal = (plan) => {
    const sub = currentSubscription;
    if (!sub || sub.isFree || Number(plan.price_inr) <= 0) return null;
    if (sub.onAutopay && !sub.isTrial) return null;
    if (sub.isTrial) {
      return { label: "Keep this plan", note: "Starts today and replaces your free trial." };
    }
    const end = sub.endsAt ? new Date(sub.endsAt) : null;
    const running = end && end.getTime() > Date.now();
    return {
      label: "Renew this plan",
      note: running
        ? `Your next ${cycleNoun(plan.billing_cycle)} starts on ${end.toLocaleDateString(
            "en-IN",
            { day: "numeric", month: "short", year: "numeric" }
          )}, when this one ends.`
        : "Starts today.",
    };
  };

  // The plan whose "Know more" was clicked, or null while the modal is closed.
  const [guidePlan, setGuidePlan] = useState(null);
  // A price card reads as a card at roughly 320px. Left to fill a wide container, two
  // of them stretch to ~600px each and stop looking like prices at all — so the grid
  // is capped to what the number of plans actually needs, and centred.
  const gridMaxWidth =
    plans.length <= 1 ? 380 : plans.length === 2 ? 700 : plans.length === 3 ? 1020 : 1340;

  // Four or more plans go four to a row on a wide screen, two on a tablet — three
  // to a row left the fourth plan stranded on a line of its own.
  const manyPlans = plans.length >= 4;
  const columnClass = manyPlans ? "col-12 col-sm-6 col-xl-3" : "col-md-6 col-lg-4";

  return (
    <div className="hw-plans">
      <style>{styles}</style>

      {showCycleTabs && (
        <div className="d-flex justify-content-center mb-4">
          <div className="hw-cycle" role="tablist" aria-label="Billing cycle">
            {["monthly", "yearly"].map((c) => (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={cycle === c}
                onClick={() => onCycleChange?.(c)}
              >
                {c === "monthly" ? "Monthly" : "Yearly"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className="row g-3 g-lg-4 justify-content-center mx-auto"
        style={{ maxWidth: gridMaxWidth }}
      >
        {plans.map((plan) => {
          const isCurrent = currentPlanId != null && plan.id === currentPlanId;
          const perMonth = monthlyEquivalent(plan);

          return (
            <div
              className={columnClass}
              style={{ maxWidth: manyPlans ? 320 : 340, flex: `1 1 ${manyPlans ? 260 : 300}px` }}
              key={plan.id}
            >
              <div
                className={`hw-card ${plan.is_popular && !isCurrent ? "hw-card--featured" : ""} ${
                  isCurrent ? "hw-card--current" : ""
                }`}
              >
                {plan.is_popular && !isCurrent && (
                  <span className="hw-ribbon">Recommended</span>
                )}

                <div className="hw-eyebrow">{plan.name}</div>

                <div className="d-flex align-items-baseline gap-2 mt-2">
                  <span className="hw-price">{formatPrice(plan.price_inr)}</span>
                  <span className="hw-per">/ {cycleNoun(plan.billing_cycle)}</span>
                </div>
                {approx(plan.price_inr) && (
                  <div className="hw-per mt-1" style={{ fontSize: ".85rem" }}>
                    {approx(plan.price_inr)} · charged in INR
                  </div>
                )}

                {/* Prices exclude GST, which is added at checkout once HappyWedz
                    is registered; before that none is charged or mentioned.
                    A free plan has no tax to mention. */}
                {gst?.exclusive && Number(plan.price_inr) > 0 && (
                  <div className="hw-gst-note">
                    + {gst.rate ? `${Number(gst.rate)}% ` : ""}GST
                  </div>
                )}
                {gst?.inclusive && Number(plan.price_inr) > 0 && (
                  <div className="hw-gst-note">
                    Including {gst.rate ? `${Number(gst.rate)}% ` : ""}GST
                  </div>
                )}

                {perMonth && (
                  <div className="hw-per mt-1" style={{ fontSize: ".82rem" }}>
                    Works out to {perMonth} a month
                  </div>
                )}

                {plan.description && <p className="hw-desc">{plan.description}</p>}

                <div className="hw-rule" />

                {/* The plan's own points, written by the admin (e.g. "Priority
                    support"), for what the storefront sections below can't say. */}
                <PlanPoints points={plan.features} />

                {/* What the money buys, as a ticked list. The sections below are
                    derived from the plan itself, so they can never drift out of step
                    with what it actually unlocks. */}
                {/* The storefront sections a plan unlocks are no longer listed on the
                    card — the plan's own points say what it offers. The full list is
                    still one tap away, and it stays derived from the plan itself. */}
                {sellableTabCount > 0 && (
                  <button
                    type="button"
                    className="hw-know-more mb-3"
                    onClick={() => setGuidePlan(plan)}
                  >
                    Know more about what you&rsquo;ll get
                    <FiArrowRight size={13} />
                  </button>
                )}

                {isCurrent && renewal(plan) ? (
                  // Buying the plan you are on is how it is renewed, and how a trial
                  // becomes paid. The server stacks a renewal after the current end
                  // date, so no paid day is lost by renewing early.
                  <>
                    <p className="hw-trial-note">{renewal(plan).note}</p>
                    <button
                      className="hw-btn hw-btn--solid"
                      disabled={!canPurchase || processing}
                      title={canPurchase ? undefined : disabledReason}
                      onClick={() => onChoose?.(plan)}
                    >
                      {processing && processingPlanId === plan.id
                        ? processingLabel || "Please wait…"
                        : renewal(plan).label}
                    </button>
                  </>
                ) : isCurrent ? (
                  <button
                    className="hw-btn hw-btn--done"
                    disabled
                    title={
                      currentSubscription?.onAutopay
                        ? "This plan renews automatically"
                        : undefined
                    }
                  >
                    {currentSubscription?.onAutopay && !currentSubscription?.isTrial
                      ? "Renews automatically"
                      : "Your current plan"}
                  </button>
                ) : Number(plan.price_inr) === 0 ? (
                  // Nothing to buy: every verified vendor without a paid plan is on
                  // the free plan automatically, and checkout refuses a zero price.
                  <button
                    className="hw-btn hw-btn--done"
                    disabled
                    title="You move to this plan automatically whenever no paid plan is running"
                  >
                    Included free
                  </button>
                ) : (
                  <button
                    className={`hw-btn ${plan.is_popular ? "hw-btn--solid" : "hw-btn--ghost"}`}
                    disabled={!canPurchase || processing}
                    title={canPurchase ? undefined : disabledReason}
                    onClick={() => onChoose?.(plan)}
                  >
                    {processing && processingPlanId === plan.id
                      ? processingLabel || "Please wait…"
                      : "Choose plan"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* One modal shared by every card, opened with the plan it describes. Wrapped
          in hw-plans because it is portalled to <body>, outside the card grid, and
          would otherwise lose the colour variables the cards are drawn with. */}
      <CenteredModal
        show={Boolean(guidePlan)}
        onClose={() => setGuidePlan(null)}
        maxWidth={560}
        labelledBy="hw-guide-title"
      >
        {guidePlan && (
          <div className="hw-plans hw-guide">
            <div className="hw-guide__head">
              <div>
                <div className="hw-eyebrow">{guidePlan.name}</div>
                <h3 id="hw-guide-title" className="hw-guide__title">
                  What you&rsquo;ll get
                </h3>
                <p className="hw-guide__sub">
                  The storefront sections this plan lets you edit, and what each one is for.
                </p>
              </div>
              <button
                type="button"
                className="hw-guide__close"
                onClick={() => setGuidePlan(null)}
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="hw-guide__body">
              {unlockedTabs(guidePlan).map((tab) => (
                <div className="hw-guide__item" key={tab.id}>
                  <span className="hw-tick" aria-hidden="true">
                    <FiCheck size={11} strokeWidth={3} />
                  </span>
                  <div>
                    <div className="hw-guide__name">{tab.label}</div>
                    {STOREFRONT_TAB_GUIDE[tab.id] && (
                      <div className="hw-guide__desc">
                        {STOREFRONT_TAB_GUIDE[tab.id]}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hw-guide__foot">
              <span>
                Business details comes with every plan &mdash; it is where your
                verification documents are kept.
              </span>
              <button
                type="button"
                className="hw-guide__done"
                onClick={() => setGuidePlan(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}
      </CenteredModal>
    </div>
  );
};

export default PlanCards;
export { formatPrice, cycleNoun, planSubtitle };
