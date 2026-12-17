// One meaning per colour across the vendor dashboard (issue 27):
// green = done, amber = needs action, red = declined or failed,
// grey = neutral or archived. Pages pass their own status words in.

const TONES = {
  ok: [
    "booked", "paid", "accepted", "approved", "replied", "responded", "active",
    "completed", "complete", "done", "published", "publish", "connected", "verified", "won", "success",
  ],
  warn: [
    "pending", "awaiting", "awaiting response", "plan_selected", "new", "unread", "due", "draft",
    "sent", "partially_paid", "partial", "in_review", "under_review", "processing", "needs_action", "trial",
  ],
  bad: [
    "declined", "rejected", "cancelled", "canceled", "failed", "overdue", "expired", "lost", "error", "disconnected",
  ],
  neutral: ["archived", "closed", "inactive", "hidden", "hide", "unknown"],
};

const LOOKUP = new Map(
  Object.entries(TONES).flatMap(([tone, words]) => words.map((w) => [w, tone]))
);

/** "Plan_Selected", "plan selected" and "plan-selected" all read the same. */
const normalise = (status) =>
  String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

/** @returns {"ok"|"warn"|"bad"|"neutral"} */
export function statusTone(status) {
  const key = normalise(status);
  return LOOKUP.get(key) || LOOKUP.get(key.replace(/_/g, " ")) || "neutral";
}

/** "plan_selected" -> "Plan selected" */
export function statusLabel(status) {
  const words = normalise(status).replace(/_/g, " ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}
