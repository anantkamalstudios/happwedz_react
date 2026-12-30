import { describe, it, expect } from "vitest";
import { telHref, vendorPhone, vendorWhatsapp, whatsappDigits, whatsappHref } from "./vendorPhone";

describe("WhatsApp links", () => {
  it("always carry the country code", () => {
    for (const saved of ["9876543210", "98765 43210", "09876543210", "+91 98765-43210", "919876543210", "00919876543210"]) {
      expect(whatsappDigits(saved)).toBe("919876543210");
    }
    expect(whatsappHref("9876543210", "Hi, a & b")).toBe("https://wa.me/919876543210?text=Hi%2C%20a%20%26%20b");
  });
  it("take the first of two numbers", () => {
    expect(whatsappDigits("9876543210 / 9123456789")).toBe("919876543210");
    expect(telHref("9876543210, 9123456789")).toBe("tel:9876543210");
  });
  it("keep a foreign number and refuse a landline or a placeholder", () => {
    expect(whatsappDigits("+971 50 123 4567")).toBe("971501234567");
    expect(whatsappHref("020 2434 5678")).toBe("");
    expect(whatsappHref("0000000000")).toBe("");
    expect(whatsappHref(undefined)).toBe("");
    expect(telHref("")).toBe("");
    expect(telHref("919540022200")).toBe("tel:+919540022200");
    expect(telHref("+91 98765 43210")).toBe("tel:+919876543210");
  });
});

describe("the numbers saved in Contact Details", () => {
  const vendor = { phone: "9000000001" };
  it("come first, WhatsApp having its own", () => {
    const service = { vendor, attributes: { contact: { phone: "9000000002", whatsapp: "9000000003" } } };
    expect(vendorPhone(service)).toBe("9000000002");
    expect(vendorWhatsapp(service)).toBe("9000000003");
  });
  it("fall back to the account's phone", () => {
    expect(vendorPhone({ vendor, attributes: { contact: { phone: "", whatsapp: "" } } })).toBe("9000000001");
    expect(vendorWhatsapp({ vendor })).toBe("9000000001");
  });
});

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
