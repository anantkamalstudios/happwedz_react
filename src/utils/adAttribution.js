// Remembers the ad a visitor clicked to reach happywedz.com, so the enquiry
// they send later (maybe after logging in, maybe days later) can say so.
// The backend keeps a fixed set of these fields (services/adSource.js) and
// the admin "Ad leads" page reports on them. No personal data is stored.

const KEY = "hw_ad_click";
const WINDOW_MS = 90 * 24 * 60 * 60 * 1000; // Google's conversion window

const PARAMS = {
  gclid: "gclid",
  gbraid: "gbraid",
  wbraid: "wbraid",
  fbclid: "fbclid",
  utm_source: "utmSource",
  utm_medium: "utmMedium",
  utm_campaign: "utmCampaign",
  utm_term: "utmTerm",
  utm_content: "utmContent",
};

/** The ad click in a landing URL, or null when it has none. */
export function readAdClick({ search, pathname, referrer, host }, now = new Date()) {
  const params = new URLSearchParams(search || "");
  const click = {};
  for (const [param, field] of Object.entries(PARAMS)) {
    const value = params.get(param);
    if (value) click[field] = value.slice(0, 500);
  }
  if (!Object.keys(click).length) return null;

  click.landingPage = (pathname || "/").slice(0, 300);
  try {
    const from = referrer ? new URL(referrer).hostname : "";
    if (from && from !== host) click.referrer = from;
  } catch {
    // Not a URL: leave it out.
  }
  click.clickedAt = now.toISOString();
  return click;
}

/** Call once when the site opens. The latest ad click wins, as in Google Ads. */
export function rememberAdClick(win = window) {
  try {
    const click = readAdClick({
      search: win.location.search,
      pathname: win.location.pathname,
      referrer: win.document.referrer,
      host: win.location.hostname,
    });
    if (click) win.localStorage.setItem(KEY, JSON.stringify(click));
  } catch {
    // Storage blocked (private mode): the enquiry simply goes without it.
  }
}

/** The remembered ad click to send with an enquiry, or undefined. */
export function currentAdSource(win = window, now = Date.now()) {
  try {
    const click = JSON.parse(win.localStorage.getItem(KEY) || "null");
    if (!click || typeof click !== "object") return undefined;
    const at = Date.parse(click.clickedAt);
    if (!at || now - at > WINDOW_MS) {
      win.localStorage.removeItem(KEY);
      return undefined;
    }
    return click;
  } catch {
    return undefined;
  }
}

const cleanPath = (path) => {
  try {
    return decodeURIComponent(String(path || "")).toLowerCase().replace(/\/+$/, "");
  } catch {
    return String(path || "").toLowerCase().replace(/\/+$/, "");
  }
};

/** Did a paid ad bring this visitor to this very page (a vendor's own ad)? */
export function cameFromAdTo(pathname, win = window, now = Date.now()) {
  const click = currentAdSource(win, now);
  if (!click) return false;
  const paid =
    click.gclid || click.gbraid || click.wbraid || click.fbclid ||
    /^(cpc|ppc|paid|paid_?search|paid_?social|display|ads?)$/i.test(click.utmMedium || "");
  return Boolean(paid) && cleanPath(click.landingPage) === cleanPath(pathname);
}
