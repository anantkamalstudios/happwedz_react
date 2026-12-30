/**
 * When the small "Is your date free?" bar may appear on a vendor's page: not
 * again for 7 days after it was closed, and not once the couple has enquired
 * with this vendor.
 */
const CLOSED_KEY = "hw_nudge_closed";
const ENQUIRED_KEY = "hw_enquired";
const DAY = 24 * 60 * 60 * 1000;

const read = (key, storage) => {
  try {
    return JSON.parse(storage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const write = (key, value, storage) => {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked (private mode): the bar may simply appear again.
  }
};

export function nudgeAllowed(vendorId, now = Date.now(), storage = window.localStorage) {
  const closed = Number(read(CLOSED_KEY, storage)) || 0;
  if (closed && now - closed < 7 * DAY) return false;
  return !(read(ENQUIRED_KEY, storage) || {})[vendorId];
}

export const closeNudge = (now = Date.now(), storage = window.localStorage) => write(CLOSED_KEY, now, storage);

export function rememberEnquiry(vendorId, now = Date.now(), storage = window.localStorage) {
  if (!vendorId) return;
  const recent = Object.entries(read(ENQUIRED_KEY, storage) || {}).filter(([, at]) => now - at < 90 * DAY);
  write(ENQUIRED_KEY, { ...Object.fromEntries(recent), [vendorId]: now }, storage);
}
