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
});
