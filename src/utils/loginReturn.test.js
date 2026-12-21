import { describe, it, expect } from "vitest";
import { authUrlWithReturn, safeReturnPath, loginLinkProps } from "./loginReturn";
import { publicListingPath } from "../components/layouts/vendors/vendorChrome";

describe("authUrlWithReturn", () => {
  it("carries the page the user was on, with its query", () => {
    const url = authUrlWithReturn("/customer-login", { pathname: "/write-review/42", search: "?x=1", hash: "" });
    expect(new URL(url, "https://a.b").searchParams.get("redirect")).toBe("/write-review/42?x=1");
    expect(url.startsWith("/customer-login?")).toBe(true);
  });

  it("adds extra params (session expired)", () => {
    const url = authUrlWithReturn("/vendor-login", "/vendor-dashboard/crm", { session: "expired" });
    const q = new URL(url, "https://a.b").searchParams;
    expect(q.get("redirect")).toBe("/vendor-dashboard/crm");
    expect(q.get("session")).toBe("expired");
  });

  it("never returns to an auth page, home, or another site", () => {
    expect(authUrlWithReturn("/customer-login", "/customer-login?redirect=/x")).toBe("/customer-login");
    expect(authUrlWithReturn("/customer-login", "/customer-register")).toBe("/customer-login");
    expect(authUrlWithReturn("/customer-login", "/")).toBe("/customer-login");
    expect(authUrlWithReturn("/customer-login", "//evil.com/x")).toBe("/customer-login");
    expect(authUrlWithReturn("/customer-login", "https://evil.com")).toBe("/customer-login");
    expect(authUrlWithReturn("/customer-login", null)).toBe("/customer-login");
  });
});

describe("safeReturnPath", () => {
  it("keeps internal pages and drops the rest", () => {
    expect(safeReturnPath("/details/info/abc")).toBe("/details/info/abc");
    expect(safeReturnPath("/vendor-login")).toBe(null);
    expect(safeReturnPath("/user-forgot-password")).toBe(null);
    expect(safeReturnPath("javascript:alert(1)")).toBe(null);
  });
});

describe("loginLinkProps", () => {
  it("gives both the URL and the router state", () => {
    const loc = { pathname: "/shop", search: "", hash: "", state: { a: 1 } };
    const { to, state } = loginLinkProps(loc);
    expect(to).toBe("/customer-login?redirect=%2Fshop");
    expect(state.from).toBe(loc);
  });
});

describe("publicListingPath (View my storefront)", () => {
  it("uses the row's real slug, not the stale attributes.slug", () => {
    const service = {
      id: 73999,
      slug: "nikhil-photography-nashik-73999",
      attributes: { slug: "nikhil-photography" },
    };
    expect(publicListingPath(service)).toBe("/details/info/nikhil-photography-nashik-73999");
  });

  it("falls back to the id", () => {
    expect(publicListingPath({ id: 5, attributes: { slug: "old" } })).toBe("/details/info/5");
    expect(publicListingPath(null)).toBe(null);
  });
});
