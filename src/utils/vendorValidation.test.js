import { describe, expect, it } from "vitest";
import {
  INDIAN_STATES,
  distanceKm,
  isRealStreetAddress,
  isValidWebsite,
  tidyCase,
  isIndianState,
  isValidGstin,
  isValidIndianMobile,
  isValidPin,
  normaliseIndianMobile,
  normaliseState,
  validateVendorContact,
} from "./vendorValidation";

describe("normaliseState", () => {
  it("capitalises a lower-case state", () => {
    expect(normaliseState("maharashtra")).toBe("Maharashtra");
    expect(normaliseState("  TAMIL   nadu ")).toBe("Tamil Nadu");
  });
  it("maps old and short spellings", () => {
    expect(normaliseState("Orissa")).toBe("Odisha");
    expect(normaliseState("new delhi")).toBe("Delhi");
    expect(normaliseState("J&K")).toBe("Jammu and Kashmir");
  });
  it("tidies a value that is not a state without inventing one", () => {
    expect(normaliseState("some place")).toBe("Some Place");
    expect(isIndianState("some place")).toBe(false);
  });
  it("leaves empty values empty", () => {
    expect(normaliseState("")).toBe("");
    expect(normaliseState(null)).toBe("");
  });
  it("lists every state and UT once", () => {
    expect(new Set(INDIAN_STATES).size).toBe(INDIAN_STATES.length);
    expect(INDIAN_STATES.length).toBe(36);
  });
});

describe("isValidPin", () => {
  it("accepts six digits", () => {
    expect(isValidPin("422005")).toBe(true);
    expect(isValidPin("422 005")).toBe(true);
  });
  it("rejects short, long, lettered or zero-led codes", () => {
    for (const bad of ["42200", "4220051", "42200a", "022005", ""]) expect(isValidPin(bad)).toBe(false);
  });
});

describe("Indian mobile", () => {
  it("accepts 10 digits starting 6-9, with common prefixes", () => {
    expect(normaliseIndianMobile("9876543210")).toBe("9876543210");
    expect(normaliseIndianMobile("+91 98765-43210")).toBe("9876543210");
    expect(normaliseIndianMobile("919876543210")).toBe("9876543210");
    expect(normaliseIndianMobile("09876543210")).toBe("9876543210");
  });
  it("rejects landline-like or short numbers", () => {
    for (const bad of ["5876543210", "987654321", "98765432101", "abcdefghij"]) {
      expect(isValidIndianMobile(bad)).toBe(false);
    }
  });
});

describe("isValidGstin", () => {
  it("accepts the 15-character format, any case", () => {
    expect(isValidGstin("27ABCDE1234F1Z5")).toBe(true);
    expect(isValidGstin("27abcde1234f1z5")).toBe(true);
  });
  it("rejects wrong length or shape", () => {
    for (const bad of ["27ABCDE1234F1Z", "27ABCDE1234F1X5", "ABCDE1234F1Z5XX"]) expect(isValidGstin(bad)).toBe(false);
  });
});

describe("validateVendorContact", () => {
  it("passes a complete, valid block", () => {
    expect(
      validateVendorContact(
        { phone: "9876543210", state: "maharashtra", zip: "422005", gstin: "" },
        { required: ["phone"] },
      ),
    ).toEqual({});
  });
  it("reports each bad field, and GSTIN stays optional", () => {
    const errors = validateVendorContact(
      { phone: "12345", state: "Atlantis", zip: "4220", gstin: "bad", email: "asha@example.c" },
      { required: ["city"] },
    );
    expect(Object.keys(errors).sort()).toEqual(["city", "email", "gstin", "phone", "state", "zip"]);
  });
});


describe("tidyCase", () => {
  it("puts text typed in capitals into normal case", () => {
    expect(tidyCase("NASHIK, MAHARASHTRA, 422005")).toBe("Nashik, Maharashtra, 422005");
    expect(tidyCase("SHOP NO.12, COLLEGE ROAD")).toBe("Shop No.12, College Road");
  });
  it("leaves mixed-case text alone", () => {
    expect(tidyCase("McLeod Road, IIT Gate")).toBe("McLeod Road, IIT Gate");
  });
});

describe("isRealStreetAddress", () => {
  const where = { city: "Nashik", state: "Maharashtra", pincode: "422005" };
  it("rejects an address that is only the city and state", () => {
    expect(isRealStreetAddress("NASHIK, MAHARASHTRA", where)).toBe(false);
    expect(isRealStreetAddress("Nashik, maharashtra 422005, India", where)).toBe(false);
    expect(isRealStreetAddress("", where)).toBe(false);
  });
  it("accepts a real street, with or without the city in it", () => {
    expect(isRealStreetAddress("12 College Road, Nashik", where)).toBe(true);
    expect(isRealStreetAddress("Gangapur Road", where)).toBe(true);
    expect(isRealStreetAddress("Plot 7", where)).toBe(true);
  });
});

describe("isValidWebsite", () => {
  it("accepts ordinary website addresses", () => {
    for (const ok of ["https://happywedz.com", "happywedz.com", "http://www.asha-decor.in/gallery", "https://studio.co.in"]) {
      expect(isValidWebsite(ok), ok).toBe(true);
    }
  });
  it("rejects broken ones", () => {
    for (const bad of ["https://happywedz.c", "happywedz", "ftp://happywedz.com", "https://happy wedz.com", "", "https://"]) {
      expect(isValidWebsite(bad), bad).toBe(false);
    }
  });
});

describe("distanceKm", () => {
  it("measures Nashik to Nagpur at roughly 600 km", () => {
    const nashik = { lat: 19.9975, lng: 73.7898 };
    const nearNagpur = { lat: 21.28, lng: 78.91 };
    const d = distanceKm(nashik, nearNagpur);
    expect(d).toBeGreaterThan(500);
    expect(d).toBeLessThan(600);
  });
  it("is zero for the same point", () => {
    expect(distanceKm({ lat: 20, lng: 73 }, { lat: 20, lng: 73 })).toBe(0);
  });
});
