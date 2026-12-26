import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { trackEnquiryConversion } from "./adConversions";

describe("trackEnquiryConversion", () => {
  let gtag;
  beforeEach(() => {
    gtag = vi.fn();
    globalThis.window = { gtag };
  });
  afterEach(() => {
    delete globalThis.window;
  });

  it("sends one conversion for a Nahata Lawns enquiry", () => {
    expect(trackEnquiryConversion(99448)).toBe(true);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "conversion", {
      send_to: "AW-18143448809/r7nQCJHvndEdEOmdvMtD",
      value: 1.0,
      currency: "INR",
    });
  });

  it("ignores other vendors, including the Nahata listing id", () => {
    expect(trackEnquiryConversion(12345)).toBe(false);
    expect(trackEnquiryConversion("98342")).toBe(false);
    expect(trackEnquiryConversion(undefined)).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("does nothing when the Google tag is blocked or missing", () => {
    globalThis.window = {};
    expect(trackEnquiryConversion(99448)).toBe(false);
  });
});
