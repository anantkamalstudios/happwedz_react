import { describe, it, expect } from "vitest";
import { cameFromAdTo, readAdClick, rememberAdClick, currentAdSource } from "./adAttribution";

const NOW = new Date("2026-12-26T10:00:00Z");

const fakeWindow = (search, store = {}) => ({
  location: { search, pathname: "/venues/pune/nahata-lawns", hostname: "happywedz.com" },
  document: { referrer: "https://www.google.com/" },
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = v;
    },
    removeItem: (k) => {
      delete store[k];
    },
  },
  store,
});

describe("readAdClick", () => {
  it("reads the Google click id and utm tags from the landing URL", () => {
    const click = readAdClick(
      {
        search: "?gclid=Cj0abc&utm_source=google&utm_medium=cpc&utm_campaign=pune_venues&x=1",
        pathname: "/venues/pune/nahata-lawns",
        referrer: "https://www.google.com/",
        host: "happywedz.com",
      },
      NOW,
    );
    expect(click).toEqual({
      gclid: "Cj0abc",
      utmSource: "google",
      utmMedium: "cpc",
      utmCampaign: "pune_venues",
      landingPage: "/venues/pune/nahata-lawns",
      referrer: "www.google.com",
      clickedAt: "2026-12-26T10:00:00.000Z",
    });
  });

  it("ignores ordinary visits and our own site as referrer", () => {
    expect(readAdClick({ search: "?page=2", pathname: "/" }, NOW)).toBeNull();
    const click = readAdClick(
      { search: "?gclid=1", pathname: "/", referrer: "https://happywedz.com/x", host: "happywedz.com" },
      NOW,
    );
    expect(click.referrer).toBeUndefined();
  });
});

describe("remember and send", () => {
  it("keeps the latest ad click for the enquiry", () => {
    const win = fakeWindow("?gclid=first");
    rememberAdClick(win);
    win.location.search = "?gclid=second";
    rememberAdClick(win);
    win.location.search = ""; // later page views without the tag keep it
    rememberAdClick(win);
    expect(currentAdSource(win).gclid).toBe("second");
  });

  it("forgets a click older than 90 days", () => {
    const win = fakeWindow("", {
      hw_ad_click: JSON.stringify({ gclid: "old", clickedAt: "2026-08-01T00:00:00Z" }),
    });
    expect(currentAdSource(win, NOW.getTime())).toBeUndefined();
    expect(win.store.hw_ad_click).toBeUndefined();
  });

  it("sends nothing when there was no ad click or storage is broken", () => {
    expect(currentAdSource(fakeWindow(""))).toBeUndefined();
    expect(currentAdSource({ localStorage: { getItem: () => "{bad" } })).toBeUndefined();
  });
});

describe("cameFromAdTo", () => {
  const visit = (search) => {
    const win = fakeWindow(search);
    rememberAdClick(win, NOW.getTime());
    return win;
  };
  const page = "/venues/pune/nahata-lawns";
  it("is true on the page the ad opened, also after the address loses its gclid", () => {
    const win = visit("?gclid=abc");
    win.location.search = "";
    expect(cameFromAdTo(page, win, NOW.getTime())).toBe(true);
    expect(cameFromAdTo(`${page}/`, win, NOW.getTime())).toBe(true);
  });
  it("is false on every other page and for a visit without an ad", () => {
    expect(cameFromAdTo("/venues/pune/other", visit("?gclid=abc"), NOW.getTime())).toBe(false);
    expect(cameFromAdTo(page, visit(""), NOW.getTime())).toBe(false);
  });
  it("counts paid tags but not a newsletter", () => {
    expect(cameFromAdTo(page, visit("?utm_source=google&utm_medium=cpc"), NOW.getTime())).toBe(true);
    expect(cameFromAdTo(page, visit("?utm_source=newsletter&utm_medium=email"), NOW.getTime())).toBe(false);
  });
});
