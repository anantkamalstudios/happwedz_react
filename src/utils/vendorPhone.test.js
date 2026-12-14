import { describe, it, expect } from "vitest";
import { vendorPhone } from "./vendorPhone";

describe("vendorPhone", () => {
  it("prefers the listing phone over the account placeholder", () => {
    expect(vendorPhone({ attributes: { Phone: "8605140626" }, vendor: { phone: "0000000000" } })).toBe("8605140626");
  });
  it("falls back to the account phone when the listing has none", () => {
    expect(vendorPhone({ attributes: {}, vendor: { phone: "919540022200" } })).toBe("919540022200");
  });
  it("treats zeros and short values as no phone", () => {
    expect(vendorPhone({ attributes: { Phone: "000" }, vendor: { phone: "0000000000" } })).toBe("");
    expect(vendorPhone({})).toBe("");
    expect(vendorPhone(null)).toBe("");
  });
  it("keeps international formatting", () => {
    expect(vendorPhone({ attributes: { Phone: " +18001234567 " } })).toBe("+18001234567");
  });
});
