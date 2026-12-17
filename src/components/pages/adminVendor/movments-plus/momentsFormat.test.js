import { describe, it, expect } from "vitest";
import {
  filterCodes,
  pageOf,
  codesForEvent,
  setupSteps,
  plural,
  formatStorage,
  storageLine,
  usagePercent,
  formatDay,
  formatWhen,
  recentActivity,
  codeStatus,
  codeTotals,
  eventName,
  limitState,
} from "./momentsFormat";

const NOW = new Date("2026-12-17T12:00:00Z");
const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();
const H = 3600000;
const D = 24 * H;

describe("plural (issue 17)", () => {
  it("says 1 file, 13 files", () => {
    expect(plural(1, "file")).toBe("1 file");
    expect(plural(13, "file")).toBe("13 files");
    expect(plural(0, "item")).toBe("0 items");
    expect(plural(1240, "photo")).toBe("1,240 photos");
  });
});

describe("storage (issue 6)", () => {
  it("uses one unit style everywhere", () => {
    expect(formatStorage(158.25)).toBe("158 MB");
    expect(formatStorage(256000)).toBe("250 GB");
    expect(formatStorage(5120)).toBe("5 GB");
    expect(formatStorage(1536)).toBe("1.5 GB");
    expect(formatStorage(0.3)).toBe("<1 MB");
    expect(formatStorage(0)).toBe("0 MB");
    expect(formatStorage(null)).toBe("Unlimited");
    expect(storageLine(158.25, 256000)).toBe("158 MB of 250 GB");
    expect(storageLine(158.25, null)).toBe("158 MB used");
  });
});

describe("usage percent (issue 18)", () => {
  it("never says 0% beside a visible bar", () => {
    expect(usagePercent(158, 256000).label).toBe("<1%");
    expect(usagePercent(158, 256000).value).toBeGreaterThan(0);
    expect(usagePercent(0, 256000).label).toBe("0%");
    expect(usagePercent(40, 20)).toEqual({ value: 100, label: "100%" });
    expect(usagePercent(5, null).label).toBe("Unlimited");
  });
});

describe("dates (issue 4)", () => {
  it("relative under 7 days, else 7 Sep 2026", () => {
    expect(formatWhen(ago(30 * 1000), NOW)).toBe("Just now");
    expect(formatWhen(ago(2 * H), NOW)).toBe("2 hours ago");
    expect(formatWhen(ago(1 * H), NOW)).toBe("1 hour ago");
    expect(formatWhen(ago(30 * H), NOW)).toBe("Yesterday");
    expect(formatWhen(ago(4 * D), NOW)).toBe("4 days ago");
    expect(formatWhen("2026-09-07T10:00:00Z", NOW)).toBe("7 Sep 2026");
    expect(formatDay("2026-01-30T10:00:00Z")).toBe("30 Jan 2026");
  });

  it("recent activity is newest first, from real dates only", () => {
    const items = recentActivity(
      {
        lastUploadAt: "2026-09-07T10:00:00Z",
        lastTokenCreatedAt: ago(30 * H),
        lastViewedAt: ago(2 * H),
        planStartedAt: null,
      },
      NOW
    );
    expect(items.map((i) => i.key)).toEqual(["view", "code", "upload"]);
    expect(items.map((i) => i.when)).toEqual(["2 hours ago", "Yesterday", "7 Sep 2026"]);
  });

  it("shows nothing for a vendor with no activity", () => {
    expect(recentActivity({}, NOW)).toEqual([]);
  });
});

describe("access code status (issue 1)", () => {
  it("Disabled > Expired > Active", () => {
    expect(codeStatus({ status: "active", expires_at: "2026-01-01" }, NOW)).toBe("expired");
    expect(codeStatus({ status: "disabled", expires_at: "2026-01-01" }, NOW)).toBe("disabled");
    expect(codeStatus({ status: "active", expires_at: null }, NOW)).toBe("active");
    expect(codeStatus({ status: "active", expires_at: "2027-01-01" }, NOW)).toBe("active");
    expect(codeStatus({ status: "active", effective_status: "expired" }, NOW)).toBe("expired");
  });
});

describe("access code totals (issue 2)", () => {
  it("the cards add up the same rows the table shows", () => {
    const rows = [
      { status: "active", email_sent_count: 11, view_count: 3 },
      { status: "active", email_sent_count: 2, expires_at: "2026-01-01" },
      { status: "disabled", email_sent_count: 1 },
      { status: "active" },
    ];
    expect(codeTotals(rows, NOW)).toEqual({ total: 4, active: 2, views: 3, emails: 14 });
  });
});

describe("event names (issue 3)", () => {
  it("shows the event's name, never a raw id", () => {
    expect(eventName({ event: { name: "Rimesh & Disha's Wedding" }, event_id: 41 })).toBe("Rimesh & Disha's Wedding");
    const byId = new Map([[41, { name: "From the events list" }]]);
    expect(eventName({ event_id: 41 }, byId)).toBe("From the events list");
    expect(eventName({ event_id: 1 }, byId)).toBe("No event");
  });
});

describe("plan limits (issue 7)", () => {
  const quota = {
    plan: { name: "Basic" },
    quotas: {
      accessCodes: { used: 40, limit: 20, unlimited: false },
      events: { used: 20, limit: 20, unlimited: false },
      mediaFiles: { used: 218, limit: 1000, unlimited: false },
      storage: { used: 5, limit: null, unlimited: true },
    },
  };
  it("blocks at and over the limit, with the numbers", () => {
    expect(limitState(quota, "accessCodes")).toEqual({
      blocked: true,
      message: "You've used 40 of 20 access codes on Basic.",
    });
    expect(limitState(quota, "events").blocked).toBe(true);
    expect(limitState(quota, "mediaFiles").blocked).toBe(false);
    expect(limitState(quota, "mediaFiles", 800).blocked).toBe(true);
    expect(limitState(quota, "storage").blocked).toBe(false);
    expect(limitState(null, "events").blocked).toBe(false);
  });
});

describe("setupSteps (issue 15)", () => {
  it("starts with nothing done and Create event / Upload photos as the main buttons", () => {
    const { steps, doneCount, complete } = setupSteps({});
    expect(doneCount).toBe(0);
    expect(complete).toBe(false);
    expect(steps.map((s) => s.action.label)).toEqual(["Create event", "Upload photos", "Share access code"]);
    expect(steps.filter((s) => s.primary).map((s) => s.key)).toEqual(["event", "upload"]);
  });

  it("asks for an access code before uploading when the vendor has an event but no code", () => {
    const upload = setupSteps({ events: 1 }).steps[1];
    expect(upload.action).toEqual({ label: "Generate access code", to: "tokens-sharing" });
    expect(setupSteps({ events: 1, codes: 1 }).steps[1].action.to).toBe("upload-media");
  });

  it("is complete once there are photos and a gallery view", () => {
    expect(setupSteps({ events: 2, codes: 1, media: 40, views: 3 }).complete).toBe(true);
    expect(setupSteps({ events: 2, codes: 1, media: 40 }).doneCount).toBe(2);
  });
});

describe("Moments+ section addresses (issues 10 and 14)", () => {
  it("gives every section its own address under /moments-plus, and back again", async () => {
    const { MOMENTS_BASE, SECTION_BY_PATH, SECTION_PATHS, sectionUrl } = await import("./momentsRoutes");
    expect(MOMENTS_BASE).toBe("/vendor-dashboard/moments-plus");
    expect(sectionUrl("dashboard")).toBe(MOMENTS_BASE);
    expect(sectionUrl("tokens-sharing")).toBe("/vendor-dashboard/moments-plus/access-codes");
    expect(sectionUrl("packages-storage")).toBe("/vendor-dashboard/moments-plus/plans");
    for (const [id, path] of Object.entries(SECTION_PATHS)) expect(SECTION_BY_PATH[path]).toBe(id);
  });
});

describe("access-code lists stay short (search, status filter, pages)", () => {
  const past = "2020-01-01T00:00:00Z";
  const codes = [
    { id: 1, token: "aaa111", status: "active", event_id: 5 },
    { id: 2, token: "bbb222", status: "active", event_id: 6, expires_at: past },
    { id: 3, token: "ccc333", status: "disabled", event_id: 5 },
    { id: 4, token: "ddd444", status: "active", event_id: 6 },
  ];
  const eventsById = new Map([[5, { id: 5, name: "Riya & Neel" }], [6, { id: 6, name: "Haldi" }]]);

  it("filters by status, using expired for a lapsed active code", () => {
    expect(filterCodes(codes, { status: "active" }).map((c) => c.id)).toEqual([1, 4]);
    expect(filterCodes(codes, { status: "expired" }).map((c) => c.id)).toEqual([2]);
    expect(filterCodes(codes, { status: "all" })).toHaveLength(4);
  });

  it("searches the code and the event name", () => {
    expect(filterCodes(codes, { query: "CCC", eventsById }).map((c) => c.id)).toEqual([3]);
    expect(filterCodes(codes, { query: "riya", eventsById }).map((c) => c.id)).toEqual([1, 3]);
  });

  it("pages a long list and clamps the page number", () => {
    const many = Array.from({ length: 23 }, (_, i) => i);
    expect(pageOf(many, 1, 10)).toMatchObject({ page: 1, pages: 3, from: 1, to: 10, total: 23 });
    expect(pageOf(many, 3, 10).items).toEqual([20, 21, 22]);
    expect(pageOf(many, 9, 10).page).toBe(3);
    expect(pageOf([], 1, 10)).toMatchObject({ pages: 1, from: 0, to: 0 });
  });

  it("offers only the chosen event's usable codes for an upload", () => {
    expect(codesForEvent(codes, 5).map((c) => c.id)).toEqual([1]);
    expect(codesForEvent(codes, "6").map((c) => c.id)).toEqual([4]);
    expect(codesForEvent(codes, "")).toEqual([]);
  });
});
