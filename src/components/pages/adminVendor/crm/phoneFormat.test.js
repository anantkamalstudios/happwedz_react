import { describe, expect, it } from "vitest";
import { contactLabel, formatPhone, isPhoneNumber } from "./phoneFormat";

describe("formatPhone", () => {
  it("writes an Indian number the same way however it arrives", () => {
    for (const raw of ["917757872473", "+91 77578 72473", "7757872473", "07757 872473", "+91-7757-872473"]) {
      expect(formatPhone(raw)).toBe("+91 77578 72473");
    }
  });

  it("keeps another country's number with its +", () => {
    expect(formatPhone("447911123456")).toBe("+447911123456");
    expect(formatPhone("+1 415 555 0100")).toBe("+14155550100");
  });

  it("never shows Wapzio's own id", () => {
    expect(formatPhone("IN.1449012345678901")).toBe("");
    expect(isPhoneNumber("IN.1449012345678901")).toBe(false);
  });

  it("is empty for nothing, and leaves a short code as typed", () => {
    expect(formatPhone(null)).toBe("");
    expect(formatPhone("")).toBe("");
    expect(formatPhone("12345")).toBe("12345");
  });
});

describe("contactLabel", () => {
  it("prefers the name", () => {
    expect(contactLabel("Asha Patil", "917757872473")).toBe("Asha Patil");
  });

  it("falls back to the formatted number", () => {
    expect(contactLabel(null, "917757872473")).toBe("+91 77578 72473");
    expect(contactLabel("917757872473", "917757872473")).toBe("+91 77578 72473");
  });

  it("says Unknown number instead of an id", () => {
    expect(contactLabel(null, "IN.1449012345678901")).toBe("Unknown number");
  });
});
