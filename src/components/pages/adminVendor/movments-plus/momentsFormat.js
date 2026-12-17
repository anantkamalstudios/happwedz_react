// One way to show numbers, sizes, dates and statuses across every Moments+
// section. Before this, Analytics said "158.25 MB used of 256000 MB" while the
// Dashboard said "250 GB", dates came in three formats, and "1 files" was common.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const toDate = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "1 file", "13 files", "1,240 photos". */
export function plural(count, singular, pluralForm = `${singular}s`) {
  const n = Number(count) || 0;
  return `${n.toLocaleString("en-IN")} ${n === 1 ? singular : pluralForm}`;
}

/** A size given in MB: "0 MB", "<1 MB", "158 MB", "1.5 GB", "250 GB", "2 TB"; null = "Unlimited". */
export function formatStorage(mb) {
  if (mb === null || mb === undefined) return "Unlimited";
  const n = Number(mb) || 0;
  if (n <= 0) return "0 MB";
  if (n < 1) return "<1 MB";
  if (n < 1024) return `${Math.round(n)} MB`;
  const gb = n / 1024;
  if (gb < 1024) return `${Number(gb.toFixed(gb < 10 ? 1 : 0))} GB`;
  return `${Number((gb / 1024).toFixed(1))} TB`;
}

/** "158 MB of 250 GB", or "158 MB used" on an unlimited plan. */
export function storageLine(usedMb, limitMb) {
  if (limitMb === null || limitMb === undefined) return `${formatStorage(usedMb)} used`;
  return `${formatStorage(usedMb)} of ${formatStorage(limitMb)}`;
}

/**
 * A percentage for a usage bar and its label, so they never disagree:
 * a 0.3% bar is a visible sliver, so its label says "<1%", not "0%".
 */
export function usagePercent(used, limit) {
  if (limit === null || limit === undefined) return { value: 0, label: "Unlimited" };
  const l = Number(limit) || 0;
  const u = Number(used) || 0;
  if (l <= 0) return u > 0 ? { value: 100, label: "100%" } : { value: 0, label: "0%" };
  const raw = (u / l) * 100;
  if (raw <= 0) return { value: 0, label: "0%" };
  if (raw < 1) return { value: raw, label: "<1%" };
  const value = Math.min(100, raw);
  return { value, label: `${Math.min(100, Math.round(raw))}%` };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "7 Sep 2026". Built by hand: en-GB writes "Sept" in newer browsers. */
export function formatDay(value) {
  const d = toDate(value);
  if (!d) return "";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Just now", "5 min ago", "3 hours ago", "Yesterday", "4 days ago", then "7 Sep 2026". */
export function formatWhen(value, now = new Date()) {
  const d = toDate(value);
  if (!d) return "";
  const diff = now.getTime() - d.getTime();
  if (diff < 0) return formatDay(d); // a future date: say the date
  if (diff < MINUTE) return "Just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`;
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hour") + " ago";
  if (diff < 2 * DAY) return "Yesterday";
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} days ago`;
  return formatDay(d);
}

/**
 * Recent Activity from real dates only, newest first. Entries with no date are
 * left out rather than shown as "Never".
 */
export function recentActivity(activity = {}, now = new Date()) {
  const items = [
    { key: "view", label: "Gallery viewed", at: activity.lastViewedAt },
    { key: "upload", label: "Photos uploaded", at: activity.lastUploadAt },
    { key: "code", label: "Access code created", at: activity.lastTokenCreatedAt },
    { key: "plan", label: "Plan started", at: activity.planStartedAt },
  ];
  return items
    .map((item) => ({ ...item, date: toDate(item.at) }))
    .filter((item) => item.date && item.date.getTime() <= now.getTime() + MINUTE)
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map(({ key, label, date }) => ({ key, label, at: date.toISOString(), when: formatWhen(date, now) }));
}

/**
 * Disabled beats Expired beats Active. Uses the server's effective_status when
 * it sent one; works it out from status and expires_at otherwise.
 */
export function codeStatus(token, now = new Date()) {
  if (!token) return null;
  if (token.status === "disabled") return "disabled";
  if (token.effective_status) return token.effective_status;
  const expires = toDate(token.expires_at);
  if (expires && expires.getTime() <= now.getTime()) return "expired";
  return "active";
}

export const CODE_STATUS_LABEL = { active: "Active", expired: "Expired", disabled: "Disabled" };
// The dashboard's status chip tones (shared/statusTone): green, grey, red.
export const CODE_STATUS_TONE = { active: "ok", expired: "neutral", disabled: "bad" };

/** The totals the Access codes cards show, from the same rows the table shows. */
export function codeTotals(tokens = [], now = new Date()) {
  return tokens.reduce(
    (acc, t) => {
      acc.total += 1;
      if (codeStatus(t, now) === "active") acc.active += 1;
      acc.views += Number(t.view_count) || 0;
      acc.emails += Number(t.email_sent_count) || 0;
      return acc;
    },
    { total: 0, active: 0, views: 0, emails: 0 }
  );
}

/** The name a code's event goes by, never a raw id. */
export const eventName = (token, eventsById) =>
  token?.event?.name || eventsById?.get?.(Number(token?.event_id))?.name || "No event";

const UNIT = { events: ["event", "events"], accessCodes: ["access code", "access codes"], mediaFiles: ["media file", "media files"] };

/**
 * Can the vendor add `amount` more of this resource on their plan? Used to
 * disable a button before the vendor fills a form that the server will refuse.
 * @returns {{ blocked: boolean, message: string|null }}
 */
export function limitState(quotaResponse, key, amount = 1) {
  const q = quotaResponse?.quotas?.[key];
  if (!q || q.unlimited) return { blocked: false, message: null };
  const used = Number(q.used) || 0;
  const limit = Number(q.limit) || 0;
  if (used + amount <= limit) return { blocked: false, message: null };
  const plan = quotaResponse?.plan?.name;
  const words = UNIT[key];
  const what = words ? (limit === 1 ? words[0] : words[1]) : (q.label || key).toLowerCase();
  const usedText = used.toLocaleString("en-IN");
  return {
    blocked: true,
    message: `You've used ${usedText} of ${limit.toLocaleString("en-IN")} ${what}${plan ? ` on ${plan}` : ""}.`,
  };
}

/**
 * The three set-up steps shown on the Moments+ overview until all are done:
 * create an event, upload its photos, share the gallery. Upload needs an
 * access code (photos are filed under one), so step 2 says so when there is
 * none yet and sends the vendor to make one first.
 *
 * Returns { steps: [{key, title, text, done, action, primary}], doneCount, complete }.
 */
export const setupSteps = ({ events = 0, media = 0, codes = 0, views = 0 } = {}) => {
  const steps = [
    {
      key: "event",
      title: "Create an event",
      text: "One event per wedding, with the couple's names and the date.",
      done: events > 0,
      action: { label: "Create event", to: "events" },
      primary: true,
    },
    {
      key: "upload",
      title: "Upload photos",
      text:
        codes > 0
          ? "Add the photos and videos to an album in that event."
          : "Generate an access code for the event, then add the photos to it.",
      done: media > 0,
      action:
        codes > 0 || events === 0
          ? { label: "Upload photos", to: "upload-media" }
          : { label: "Generate access code", to: "tokens-sharing" },
      primary: true,
    },
    {
      key: "share",
      title: "Share the gallery",
      text: "Send the access code to the couple; they can pass it to guests.",
      done: views > 0,
      action: { label: "Share access code", to: "tokens-sharing" },
      primary: false,
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return { steps, doneCount, complete: doneCount === steps.length };
};

/**
 * Access codes narrowed by a search box and a status filter, for the code
 * lists on Upload and Access codes. The search matches the code itself or its
 * event's name; status is "all" or one of active / expired / disabled.
 */
export const filterCodes = (tokens = [], { query = "", status = "all", eventsById } = {}) => {
  const q = String(query).trim().toLowerCase();
  return tokens.filter((t) => {
    if (status !== "all" && codeStatus(t) !== status) return false;
    if (!q) return true;
    return (
      String(t.token || "").toLowerCase().includes(q) ||
      eventName(t, eventsById).toLowerCase().includes(q)
    );
  });
};

/** One page of a list: { items, page, pages, from, to, total } (page is 1-based and clamped). */
export const pageOf = (list = [], page = 1, size = 10) => {
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const p = Math.min(Math.max(1, Number(page) || 1), pages);
  const start = (p - 1) * size;
  const items = list.slice(start, start + size);
  return { items, page: p, pages, from: total ? start + 1 : 0, to: start + items.length, total };
};

/** The codes an upload to this event can go under: the event's own usable codes. */
export const codesForEvent = (tokens = [], eventId) =>
  eventId
    ? tokens.filter((t) => String(t.event_id) === String(eventId) && codeStatus(t) === "active")
    : [];
