import { describe, expect, it } from "vitest";
import { listingVisibility } from "./listingVisibility";

const on = { statusEnforced: true, accountApproved: true };
const live = { status: "publish", media: ["/a.jpg"] };

describe("listingVisibility (issue 19)", () => {
  it("says nothing until the facts are loaded", () => {
    expect(listingVisibility({ listing: null, service: live })).toEqual({ visible: true, known: false });
  });
  it("is visible whatever the status while the site does not enforce it", () => {
    const r = listingVisibility({ listing: { statusEnforced: false }, service: { status: "hide" }, verificationStatus: "pending" });
    expect(r.visible).toBe(true);
  });
  it("explains a pending verification", () => {
    const r = listingVisibility({ listing: on, service: live, verificationStatus: "pending" });
    expect(r.visible).toBe(false);
    expect(r.reason).toMatch(/verifying/);
  });
  it("asks for verification when none was submitted or it was rejected", () => {
    expect(listingVisibility({ listing: on, service: live, verificationStatus: null }).action.label).toBe("Verify business");
    expect(listingVisibility({ listing: on, service: live, verificationStatus: "rejected" }).reason).toMatch(/not approved/);
  });
  it("sends a hidden listing with no photos to Photos", () => {
    const r = listingVisibility({ listing: on, service: { status: "hide", media: [] }, verificationStatus: "approved" });
    expect(r.action.to).toBe("/vendor-dashboard/vendor-store-front?section=photos");
  });
  it("points a listing hidden on purpose at the visibility control", () => {
    const r = listingVisibility({ listing: on, service: { status: "hide", media: ["/a.jpg"] }, verificationStatus: "approved" });
    expect(r.reason).toMatch(/hidden/);
    expect(r.action.to).toMatch(/field=visibility/);
  });
  it("is visible when published, verified and approved", () => {
    expect(listingVisibility({ listing: on, service: live, verificationStatus: "approved" })).toEqual({ visible: true, known: true });
  });
  it("waits on account approval last", () => {
    const r = listingVisibility({ listing: { statusEnforced: true, accountApproved: false }, service: live, verificationStatus: "approved" });
    expect(r.visible).toBe(false);
    expect(r.action).toBeUndefined();
  });
});
