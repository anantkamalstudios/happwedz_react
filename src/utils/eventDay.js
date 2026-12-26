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
