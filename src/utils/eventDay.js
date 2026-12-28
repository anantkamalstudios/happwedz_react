// The picked event day as YYYY-MM-DD in the couple's own time zone, or null.
// (Sending the Date itself gives a UTC timestamp, which in India lands on the
// previous day once the server keeps only the date.)
export function eventDay(d) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * A vendor's saved available dates (strings, or { date }) as YYYY-MM-DD, from
 * today on and in order. Vendors rarely remove old ones, and a past date shown
 * as available cannot be picked.
 */
export function upcomingDays(slots, today = eventDay(new Date())) {
  const days = (Array.isArray(slots) ? slots : [])
    .map((s) => String((typeof s === "string" ? s : s?.date) || "").split("T")[0].trim())
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today);
  return [...new Set(days)].sort();
}
