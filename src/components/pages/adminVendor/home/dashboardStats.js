// Numbers behind the vendor dashboard Home: the date range a filter means, how
// the chart's x-axis is bucketed, and the stat-card sparklines. Kept free of
// React so each rule can be tested on its own.
import { storefrontLink } from "../storefront/storefrontChecklist";

const DAY_MS = 24 * 60 * 60 * 1000;

export const RANGE_LABELS = {
  all_time: "All time",
  this_week: "This week",
  this_month: "This month",
  last_month: "Last month",
  custom: "Custom range",
};

const startOfDay = (d) => {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
};
const endOfDay = (d) => {
  const copy = new Date(d);
  copy.setHours(23, 59, 59, 999);
  return copy;
};

/**
 * The period a filter covers, or null when a custom range is incomplete.
 * "All time" starts at 1970; chartWindow() narrows it to where the data is.
 */
export function dateRange(filter, { customStart, customEnd, now = new Date() } = {}) {
  const today = endOfDay(now);
  switch (filter) {
    case "this_week": {
      const sinceMonday = (now.getDay() + 6) % 7;
      const start = startOfDay(now);
      start.setDate(start.getDate() - sinceMonday);
      return { start, end: today };
    }
    case "this_month":
      return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: today };
    case "last_month":
      return {
        start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        end: endOfDay(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    case "custom":
      if (!customStart || !customEnd) return null;
      return { start: startOfDay(new Date(customStart)), end: endOfDay(new Date(customEnd)) };
    case "all_time":
      return { start: new Date(0), end: today };
    default: {
      const start = startOfDay(now);
      start.setDate(start.getDate() - 29);
      return { start, end: today };
    }
  }
}

/** Whole calendar days from start to end, both included. */
export const daySpan = (start, end) =>
  Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / DAY_MS) + 1;

/** Daily up to 31 days, weekly up to about six months, monthly beyond. */
export function granularityFor(start, end) {
  const days = daySpan(start, end);
  if (days <= 31) return "day";
  if (days <= 186) return "week"; // any six calendar months
  return "month";
}

/**
 * The window the chart draws. For "All time" it starts at the earliest event
 * instead of 1970, and at least 30 days back so a new vendor's chart is not a
 * single point. Other ranges are drawn as chosen.
 */
export function chartWindow(range, filter, eventDates = []) {
  if (filter !== "all_time") return range;
  const times = eventDates.map((d) => new Date(d).getTime()).filter((t) => Number.isFinite(t));
  const fallback = startOfDay(range.end);
  fallback.setDate(fallback.getDate() - 29);
  const earliest = times.length ? startOfDay(new Date(Math.min(...times))) : fallback;
  return { start: earliest < fallback ? earliest : fallback, end: range.end };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Bucket start dates and short horizontal labels for the x-axis. */
export function buildBuckets(start, end, granularity) {
  const buckets = [];
  const last = startOfDay(end);
  let cursor = startOfDay(start);
  if (granularity === "week") cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
  if (granularity === "month") cursor = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const spansYears = start.getFullYear() !== end.getFullYear();

  while (cursor <= last) {
    const day = `${cursor.getDate()} ${MONTHS[cursor.getMonth()]}`;
    let label = day;
    if (granularity === "month") label = `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
    else if (spansYears) label = `${day} ${String(cursor.getFullYear()).slice(2)}`;
    buckets.push({ start: new Date(cursor), label });

    if (granularity === "day") cursor.setDate(cursor.getDate() + 1);
    else if (granularity === "week") cursor.setDate(cursor.getDate() + 7);
    else cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return buckets;
}

/** How many dates fall in each bucket; dates outside start..end are ignored. */
export function countByBucket(dates, buckets, { start, end }) {
  const counts = buckets.map(() => 0);
  if (!buckets.length) return counts;
  const from = start.getTime();
  const to = end.getTime();
  for (const value of dates) {
    const t = new Date(value).getTime();
    if (!Number.isFinite(t) || t < from || t > to) continue;
    let i = buckets.length - 1;
    while (i > 0 && buckets[i].start.getTime() > t) i -= 1;
    counts[i] += 1;
  }
  return counts;
}

/** The line under the chart title, naming the range and the bucket size. */
export function chartSubtitle(filter, granularity) {
  const per = { day: "per day", week: "per week", month: "per month" }[granularity] || "";
  return `Leads, profile views and wishlist saves · ${RANGE_LABELS[filter] || "Selected range"}, ${per}`;
}

/**
 * SVG path for a stat-card sparkline drawn from real values. With no data, or
 * nothing but zeros, it is a flat line along the bottom: no invented trend.
 */
export function sparklinePath(values, { width = 110, height = 46, pad = 4 } = {}) {
  const nums = (values || []).map((v) => Number(v) || 0);
  const baseline = height - pad;
  const flat = `M${pad} ${baseline}L${width - pad} ${baseline}`;
  const max = Math.max(0, ...nums);
  if (nums.length < 2 || max === 0) return { d: flat, flat: true };
  const step = (width - pad * 2) / (nums.length - 1);
  const d = nums
    .map((v, i) => {
      const x = pad + i * step;
      const y = baseline - (v / max) * (height - pad * 2);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("");
  return { d, flat: false };
}

/**
 * The "Get your listing live" checklist: the storefront sections from the
 * shared completion config, then whether the listing is published, then the
 * Google and Instagram connections the vendor's plan includes (null = not in
 * the plan, so not shown).
 */
export function listingChecklist({ storefrontItems = [], published, verificationStatus, google, instagram }) {
  const items = storefrontItems.map((s) => ({
    id: s.id,
    label: s.done ? s.label : s.todo,
    done: s.done,
    to: storefrontLink(s),
  }));

  const waiting = verificationStatus === "pending" || verificationStatus === "submitted";
  items.push({
    id: "live",
    label: published
      ? "Listing is live"
      : waiting
        ? "Waiting for HappyWedz to verify your business"
        : "Get your business verified so couples can find you",
    done: Boolean(published),
    to: storefrontLink({ tab: "business" }),
  });

  if (google !== null && google !== undefined) {
    items.push({ id: "google", label: "Connect Google Profile", done: Boolean(google), to: "/vendor-dashboard/vendor-google-profile" });
  }
  if (instagram !== null && instagram !== undefined) {
    items.push({ id: "instagram", label: "Connect Instagram", done: Boolean(instagram), to: "/vendor-dashboard/vendor-instagram" });
  }
  return items;
}
