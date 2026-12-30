// What the plan card at the foot of the sidebar says.
//
// "Premium · renews 10 Dec 2027" instead of "PREMIUM PLAN + Change Plan".
// The button only appears when there is something worth doing: Upgrade when
// another plan unlocks something this one doesn't, Renew when the plan is close to ending and will not
// renew by itself, Choose a plan when there is none or it has run out.

const DAY = 86400000;
export const RENEW_WINDOW_DAYS = 14;

export const formatPlanDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * @param {object} args
 * @param {object|null} args.subscription  access.subscription from /vendor/me/access
 * @param {string|null} args.stage         access.stage ("expired", ...)
 * @param {Array} [args.plans]             active plans with price_inr, from /vendor/subscription/plans
 * @param {Date}  [args.now]
 * @param {boolean} [args.loading]          the plan is still being read
 * @param {boolean} [args.failed]           the plan could not be read
 * @returns {{ title: string, detail: string|null, action: {label: string, tone: "primary"|"quiet"}|null }}
 */
// A plan's modules (crm, instagram...) and storefront tabs. Postgres JSON can
// arrive as a string from some drivers, so both shapes are read.
const listOf = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};
const unlocks = (plan) => new Set([...listOf(plan.modules), ...listOf(plan.allowed_tabs)].map(String));

/**
 * Is `other` an upgrade from `current`? It must unlock something the current
 * plan doesn't. A higher price alone is not enough: the same plan billed
 * yearly, or for longer, costs more without giving anything new — which is
 * why a Premium vendor was being offered "Upgrade". Plans that list no
 * modules or tabs at all fall back to price per day.
 */
export function isUpgradeFrom(current, other) {
  if (!current || !other || Number(other.id) === Number(current.id) || other.is_default_trial) return false;
  const mine = unlocks(current);
  const theirs = unlocks(other);
  if (mine.size || theirs.size) return [...theirs].some((x) => !mine.has(x));
  const perDay = (p) => Number(p.price_inr) / (Number(p.duration_days) || 30);
  return perDay(other) > perDay(current);
}

export function planCardState({ subscription, stage, plans = [], now = new Date(), loading = false, failed = false }) {
  // "No plan yet" is only for a vendor the server says has none.
  if (failed) return { title: "Could not load your plan", detail: "Check your internet, then try again.", action: null };
  if (loading) return { title: "Loading your plan…", detail: null, action: null };
  if (!subscription) {
    return stage === "expired"
      ? { title: "Your plan has ended", detail: "Renew to keep your listing live.", action: { label: "Renew plan", tone: "primary" } }
      : { title: "No plan yet", detail: "Pick a plan to unlock your storefront.", action: { label: "Choose a plan", tone: "primary" } };
  }

  const name = subscription.planName || "Your plan";

  // The free plan has no end date and needs no renewing: only an upgrade is worth offering.
  if (subscription.isFree) {
    const current = plans.find((p) => Number(p.id) === Number(subscription.planId));
    const higherExists = current ? plans.some((p) => isUpgradeFrom(current, p)) : plans.length > 0;
    return {
      title: name,
      detail: "Free · no end date",
      action: higherExists ? { label: "Upgrade", tone: "quiet" } : null,
    };
  }
  const end = subscription.isTrial ? subscription.trialEndsAt || subscription.endsAt : subscription.endsAt;
  const daysLeft = end ? Math.ceil((new Date(end).getTime() - now.getTime()) / DAY) : null;
  const renewsItself = Boolean(subscription.onAutopay) && !subscription.graceUntil;

  if (subscription.isTrial) {
    return {
      title: `${name} · free trial`,
      detail: end ? `Ends ${formatPlanDate(end)}` : null,
      action: { label: "Choose a plan", tone: "primary" },
    };
  }

  const detail = end ? `${renewsItself ? "Renews" : "Ends"} ${formatPlanDate(end)}` : null;

  if (daysLeft !== null && daysLeft <= RENEW_WINDOW_DAYS && !renewsItself) {
    return {
      title: name,
      detail: `${detail} · ${daysLeft <= 0 ? "ends today" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`}`,
      action: { label: "Renew", tone: "primary" },
    };
  }

  const current = plans.find((p) => Number(p.id) === Number(subscription.planId));
  const higherExists = current ? plans.some((p) => isUpgradeFrom(current, p)) : false;

  return {
    title: name,
    detail,
    action: higherExists ? { label: "Upgrade", tone: "quiet" } : null,
  };
}
