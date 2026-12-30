import { describe, it, expect } from "vitest";
import { checkEnquiryPhone } from "./enquiryPhone";

describe("the enquiry form's phone number", () => {
  it("takes an Indian mobile however it is typed", () => {
    for (const typed of ["9876543210", " 98765 43210 ", "+91 98765-43210", "919876543210", "09876543210", "00919876543210"]) {
      expect(checkEnquiryPhone(typed)).toEqual({ ok: true, phone: "9876543210" });
    }
  });
  it("takes a number from abroad with its country code", () => {
    expect(checkEnquiryPhone("+971 50 123 4567")).toEqual({ ok: true, phone: "+971501234567" });
  });
  it("refuses anything else", () => {
    for (const typed of ["", null, "98765", "98765432101", "1234567890", "+91 98765", "98765abc43210", "9876543210 / 9123456789"]) {
      expect(checkEnquiryPhone(typed).ok).toBe(false);
    }
  });
});
