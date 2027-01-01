import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { trackContactTap, trackEnquiryConversion } from "./adConversions";

describe("trackEnquiryConversion", () => {
  let gtag;
  beforeEach(() => {
    gtag = vi.fn();
    globalThis.window = { gtag };
  });
  afterEach(() => {
    delete globalThis.window;
  });

  it("sends one conversion per saved enquiry to the advertised venue", () => {
    expect(trackEnquiryConversion(99448)).toBe(true);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: "AW-18143448809/r7nQCJHvndEdEOmdvMtD",
      value: 1.0,
      currency: "INR",
    });
  });

  it("does nothing when the Google tag is blocked or missing", () => {
    globalThis.window = {};
    expect(trackEnquiryConversion(99448)).toBe(false);
  });

  it("counts nothing for other vendors, or when the vendor is not known", () => {
    for (const vendor of [1, "98342", undefined, null]) {
      expect(trackEnquiryConversion(vendor)).toBe(false);
      expect(trackContactTap("call", vendor, { call: "AW-1/abc" })).toBe(false);
    }
    expect(gtag).not.toHaveBeenCalled();
  });

  it("counts a call and a WhatsApp tap apart, each with its own conversion once it is set up", () => {
    expect(trackContactTap("call", 99448, {})).toBe(true);
    expect(gtag.mock.calls).toEqual([["event", "vendor_call_tap"]]);
    trackContactTap("whatsapp", "99448", { whatsapp: "AW-1/abc" });
    expect(gtag.mock.calls.slice(1)).toEqual([
      ["event", "vendor_whatsapp_tap"],
      ["event", "conversion", { send_to: "AW-1/abc" }],
    ]);
    expect(trackContactTap("other", 99448)).toBe(false);
  });
});
