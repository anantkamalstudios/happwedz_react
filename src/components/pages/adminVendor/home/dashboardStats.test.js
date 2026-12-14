import { describe, expect, it } from "vitest";
import {
  buildBuckets,
  chartSubtitle,
  chartWindow,
  countByBucket,
  dateRange,
  granularityFor,
  listingChecklist,
  sparklinePath,
} from "./dashboardStats";

const d = (y, m, day, h = 12) => new Date(y, m - 1, day, h);

describe("granularityFor (issue 14)", () => {
  it("is daily up to 31 days, weekly up to six months, monthly beyond", () => {
    expect(granularityFor(d(2026, 12, 1), d(2026, 12, 31))).toBe("day");
    expect(granularityFor(d(2026, 11, 1), d(2026, 12, 31))).toBe("week");
    expect(granularityFor(d(2026, 7, 1), d(2026, 12, 31))).toBe("week");
    expect(granularityFor(d(2025, 12, 1), d(2026, 12, 31))).toBe("month");
  });
});

describe("dateRange", () => {
  const now = d(2026, 12, 16); // a Wednesday
  it("starts this week on Monday", () => {
    expect(dateRange("this_week", { now }).start).toEqual(new Date(2026, 11, 14));
  });
  it("covers the whole of last month", () => {
    const r = dateRange("last_month", { now });
    expect(r.start).toEqual(new Date(2026, 10, 1));
    expect(r.end.getDate()).toBe(30);
  });
  it("needs both custom dates", () => {
    expect(dateRange("custom", { customStart: "2026-12-01", now })).toBeNull();
  });
});

describe("chartWindow", () => {
  const range = { start: new Date(0), end: d(2026, 12, 14, 23) };
  it("starts All time at the first event, not 1970", () => {
    const w = chartWindow(range, "all_time", [d(2026, 3, 5), d(2026, 9, 1)]);
    expect(w.start).toEqual(new Date(2026, 2, 5));
  });
  it("shows at least the last 30 days when there is no data", () => {
    const w = chartWindow(range, "all_time", []);
    expect(granularityFor(w.start, w.end)).toBe("day");
    expect(w.start.getFullYear()).toBe(2026);
  });
  it("leaves chosen ranges alone", () => {
    const chosen = { start: d(2026, 12, 1), end: d(2026, 12, 14) };
    expect(chartWindow(chosen, "this_month", [d(2020, 1, 1)])).toBe(chosen);
  });
});

describe("buildBuckets and countByBucket", () => {
  it("makes one readable label per day", () => {
    const b = buildBuckets(d(2026, 12, 1), d(2026, 12, 3), "day");
    expect(b.map((x) => x.label)).toEqual(["1 Dec", "2 Dec", "3 Dec"]);
  });
  it("starts weeks on Monday and counts each event once", () => {
    const range = { start: d(2026, 11, 4, 0), end: d(2026, 12, 14, 23) };
    const b = buildBuckets(range.start, range.end, "week");
    expect(b[0].start).toEqual(new Date(2026, 10, 2)); // Monday 2 Nov
    const counts = countByBucket([d(2026, 11, 5), d(2026, 11, 8), d(2026, 11, 9), d(2026, 1, 1)], b, range);
    expect(counts[0]).toBe(2);
    expect(counts[1]).toBe(1);
    expect(counts.reduce((a, c) => a + c, 0)).toBe(3);
  });
  it("labels months with the year", () => {
    const b = buildBuckets(d(2025, 11, 20), d(2026, 2, 3), "month");
    expect(b.map((x) => x.label)).toEqual(["Nov 2025", "Dec 2025", "Jan 2026", "Feb 2026"]);
  });
});

describe("chartSubtitle", () => {
  it("names the range instead of always saying yearly", () => {
    expect(chartSubtitle("this_month", "day")).toMatch(/This month, per day/);
    expect(chartSubtitle("all_time", "month")).not.toMatch(/Yearly/);
  });
});

describe("sparklinePath (issue 13)", () => {
  it("is flat when every value is zero or there is no data", () => {
    expect(sparklinePath([0, 0, 0]).flat).toBe(true);
    expect(sparklinePath([]).flat).toBe(true);
    expect(sparklinePath(undefined).flat).toBe(true);
  });
  it("follows real values: the highest point is the top", () => {
    const { d: path, flat } = sparklinePath([0, 5, 1], { width: 110, height: 46, pad: 4 });
    expect(flat).toBe(false);
    expect(path).toBe("M4.0 42.0L55.0 4.0L106.0 34.4");
  });
});

describe("listingChecklist (issue 12)", () => {
  const storefrontItems = [
    { id: "photos", tab: "photos", label: "Photos", todo: "Add photos of your work", done: false },
    { id: "about", tab: "vendor-basic", label: "About us", todo: "Write a short About us", done: true },
  ];

  it("links each storefront item to its section and marks it done", () => {
    const items = listingChecklist({ storefrontItems, published: false, google: null, instagram: null });
    expect(items[0]).toMatchObject({ label: "Add photos of your work", done: false, to: "/vendor-dashboard/vendor-store-front?section=photos" });
    expect(items[1]).toMatchObject({ label: "About us", done: true });
  });
  it("explains a listing waiting on verification", () => {
    const live = listingChecklist({ storefrontItems: [], published: false, verificationStatus: "pending" }).find((i) => i.id === "live");
    expect(live.label).toMatch(/Waiting/);
    expect(live.done).toBe(false);
  });
  it("only lists Google and Instagram when the plan includes them", () => {
    const ids = (g, i) => listingChecklist({ storefrontItems: [], published: true, google: g, instagram: i }).map((x) => x.id);
    expect(ids(null, null)).toEqual(["live"]);
    expect(ids(false, true)).toEqual(["live", "google", "instagram"]);
  });
});
