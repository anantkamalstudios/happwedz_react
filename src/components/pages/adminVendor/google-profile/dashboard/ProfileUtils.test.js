import { describe, expect, it } from "vitest";
import { formatDay, readableInternalNames, serviceName } from "./ProfileUtils";

describe("formatDay", () => {
  it("reads a date Google sent without a day or month", () => {
    expect(formatDay("2018-05-00")).toBe("May 2018");
    expect(formatDay("2018-00-00")).toBe("2018");
  });
  it("still reads a full date", () => {
    expect(formatDay("2026-10-21")).toMatch(/21 Oct 2026/);
    expect(formatDay("")).toBe("");
  });
});

describe("serviceName", () => {
  it("shows Google's ids as words and leaves other names alone", () => {
    expect(serviceName("job_type_id:catering")).toBe("Catering");
    expect(serviceName("job_type_id:wedding_venue_hire")).toBe("Wedding venue hire");
    expect(serviceName("Pre-wedding shoot")).toBe("Pre-wedding shoot");
  });
});

describe("readableInternalNames", () => {
  it("formats ids embedded in Google service text", () => {
    expect(readableInternalNames("job_type_id:catering, categories/gcid:wedding_venue"))
      .toBe("Catering, Wedding venue");
  });
});
