import { eventDay } from "./eventDay";

/** Days and times a couple can ask to visit. The venue confirms; the server checks the same limits. */
export const VISIT_DAYS_AHEAD = 90;
export const VISIT_TIMES = Array.from({ length: 11 }, (_, i) => `${String(i + 10).padStart(2, "0")}:00`);

export const visitTimeLabel = (time) => {
  const [hour, minute] = String(time).split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
};

/** Tomorrow to 90 days ahead, as YYYY-MM-DD. */
export const visitRange = (now = new Date()) => {
  const day = (add) => eventDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add));
  return { min: day(1), max: day(VISIT_DAYS_AHEAD - 1) };
};

/** "Sun, 3 Jan 2027 at 11:00 am", or "" */
export const visitText = (visit) => {
  if (!visit?.date || !visit?.time) return "";
  const date = new Date(`${visit.date}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${day} at ${visitTimeLabel(visit.time)}`;
};
