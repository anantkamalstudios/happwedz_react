// Helpers of the Today screen: HygieneTrack's wording (ICU placeholders), dates and the plan-off check.
import MESSAGES from "./todayMessages";

const LOCALE = "en-IN";

/** The option bodies of a plural / select: "one {…} other {…}" -> { one: "…", other: "…" }. */
function options(text) {
  const out = {};
  let i = 0;
  while (i < text.length) {
    while (i < text.length && /\s/.test(text[i])) i += 1;
    let key = "";
    while (i < text.length && text[i] !== "{" && !/\s/.test(text[i])) {
      key += text[i];
      i += 1;
    }
    while (i < text.length && text[i] !== "{") i += 1;
    if (i >= text.length) break;
    let depth = 0;
    const start = i + 1;
    for (; i < text.length; i += 1) {
      if (text[i] === "{") depth += 1;
      else if (text[i] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    out[key] = text.slice(start, i);
    i += 1;
  }
  return out;
}

/** Replace "#" outside nested braces. */
function hash(text, n) {
  let depth = 0;
  let out = "";
  for (const c of text) {
    if (c === "{") depth += 1;
    if (c === "}") depth -= 1;
    out += c === "#" && depth === 0 ? n.toLocaleString(LOCALE) : c;
  }
  return out;
}

/** Format an ICU message: {name}, {n, plural, =0 {…} one {…} other {…}}, {x, select, a {…} other {…}}. */
export function fmt(msg, values = {}) {
  if (typeof msg !== "string") return "";
  let out = "";
  let i = 0;
  while (i < msg.length) {
    const c = msg[i];
    if (c !== "{") {
      out += c;
      i += 1;
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < msg.length; j += 1) {
      if (msg[j] === "{") depth += 1;
      else if (msg[j] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    const inner = msg.slice(i + 1, j);
    i = j + 1;
    const first = inner.indexOf(",");
    if (first < 0) {
      const v = values[inner.trim()];
      out += v === undefined || v === null ? "" : String(v);
      continue;
    }
    const name = inner.slice(0, first).trim();
    const rest = inner.slice(first + 1);
    const second = rest.indexOf(",");
    const type = rest.slice(0, second).trim();
    const opts = options(rest.slice(second + 1));
    const v = values[name];
    if (type === "plural") {
      const n = Number(v) || 0;
      const branch = opts[`=${n}`] ?? (n === 1 ? opts.one : undefined) ?? opts.other ?? "";
      out += fmt(hash(branch, n), values);
    } else {
      out += fmt(opts[String(v)] ?? opts.other ?? "", values);
    }
  }
  return out;
}

/** t("dashboard.kpis.missed", { count: 2 }) */
export function t(path, values) {
  const msg = path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), MESSAGES);
  return typeof msg === "string" ? fmt(msg, values) : path;
}

export const has = (path) =>
  typeof path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), MESSAGES) === "string";

// ----- dates ---------------------------------------------------------------------------------------------------------

/** Today in this browser as YYYY-MM-DD (the API clamps a range to each property's own today). */
export function localToday(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** "YYYY-MM-DD" plus `days`. */
export function addDays(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export const dayStart = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00`);

export function formatDate(value, opts) {
  try {
    return new Intl.DateTimeFormat(LOCALE, opts).format(value instanceof Date ? value : new Date(value));
  } catch {
    return "";
  }
}

export const mediumDay = (d) => formatDate(dayStart(d), { dateStyle: "medium" });
export const mediumDateTime = (iso) => formatDate(iso, { dateStyle: "medium", timeStyle: "short" });
export const shortTime = (iso, timeZone) =>
  formatDate(iso, { hour: "2-digit", minute: "2-digit", ...(timeZone ? { timeZone } : {}) });

/** Whole calendar days from `now` to `at` (negative in the past), in this browser's time zone. */
export function daysBetween(now, at) {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  return Math.round((b - a) / 86400000);
}

// ----- errors --------------------------------------------------------------------------------------------------------

/** HygieneTrack's 402 subscription_required: the venue's Hygiene plan access is off. */
export function isPlanOff(err) {
  const r = err?.response;
  return r?.status === 402 || r?.data?.error?.code === "subscription_required";
}

export const PLAN_OFF_TEXT = "Your Cleanliness Track plan is not active";

/** Run each loader; one failure does not stop the others. Returns { key: { data } | { error } }. */
export async function loadAll(loaders) {
  const keys = Object.keys(loaders);
  const results = await Promise.allSettled(keys.map((k) => loaders[k]()));
  const out = {};
  results.forEach((r, i) => {
    out[keys[i]] = r.status === "fulfilled" ? { data: r.value } : { error: r.reason };
  });
  return out;
}

/** "?a=1&b=2" from an object, empty values left out. */
export function qs(params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}
