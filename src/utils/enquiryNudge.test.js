import { describe, it, expect, beforeEach } from "vitest";
import { closeNudge, nudgeAllowed, rememberEnquiry } from "./enquiryNudge";

const DAY = 86400000;
const now = 1_800_000_000_000;
let storage;
beforeEach(() => {
  const data = new Map();
  storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
});

describe("the small enquiry bar", () => {
  it("stays away for 7 days once closed", () => {
    expect(nudgeAllowed(7, now, storage)).toBe(true);
    closeNudge(now, storage);
    expect(nudgeAllowed(7, now + 6 * DAY, storage)).toBe(false);
    expect(nudgeAllowed(7, now + 7 * DAY, storage)).toBe(true);
  });
  it("does not come back to a couple who enquired with this vendor", () => {
    rememberEnquiry(7, now, storage);
    expect(nudgeAllowed(7, now, storage)).toBe(false);
    expect(nudgeAllowed(8, now, storage)).toBe(true);
  });
  it("works when storage is blocked", () => {
    const blocked = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    rememberEnquiry(7, now, blocked);
    expect(nudgeAllowed(7, now, blocked)).toBe(true);
  });
});
