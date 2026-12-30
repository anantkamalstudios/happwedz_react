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

  it("sends one conversion per saved enquiry, for any vendor", () => {
    expect(trackEnquiryConversion()).toBe(true);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: "AW-18143448809/r7nQCJHvndEdEOmdvMtD",
      value: 1.0,
      currency: "INR",
    });
  });

  it("does nothing when the Google tag is blocked or missing", () => {
    globalThis.window = {};
    expect(trackEnquiryConversion()).toBe(false);
  });

  it("counts a call and a WhatsApp tap apart, each with its own conversion once it is set up", () => {
    expect(trackContactTap("call", {})).toBe(true);
    expect(gtag.mock.calls).toEqual([["event", "vendor_call_tap"]]);
    trackContactTap("whatsapp", { whatsapp: "AW-1/abc" });
    expect(gtag.mock.calls.slice(1)).toEqual([
      ["event", "vendor_whatsapp_tap"],
      ["event", "conversion", { send_to: "AW-1/abc" }],
    ]);
    expect(trackContactTap("other")).toBe(false);
  });
});
