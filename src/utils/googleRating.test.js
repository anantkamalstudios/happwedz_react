import { describe, it, expect } from "vitest";
import { googleRating, googleRatingProblem } from "./googleRating";
import { visitRange, visitText, VISIT_TIMES } from "./venueVisit";

const saved = { rating: "4.8", reviews: "1,303", url: "https://maps.app.goo.gl/abc123" };

describe("the Google rating on a listing", () => {
  it("shows with a Google link", () => {
    expect(googleRating({ google_rating: saved })).toEqual({ rating: "4.8", reviews: 1303, url: saved.url });
    for (const url of ["https://www.google.com/maps/place/x", "https://www.google.co.in/maps?cid=1", "https://share.google/x"]) {
      expect(googleRating({ google_rating: { ...saved, url } })?.url).toBe(url);
    }
  });
  it("is hidden when anything is missing or the link is not Google's", () => {
    for (const change of [{ rating: "" }, { rating: 6 }, { reviews: 0 }, { url: "" }, { url: "https://google.com.evil.in/x" }, { url: "javascript:alert(1)" }, { url: "http://maps.app.goo.gl/a" }]) {
      expect(googleRating({ google_rating: { ...saved, ...change } })).toBeNull();
    }
    expect(googleRating({})).toBeNull();
    expect(googleRating(undefined)).toBeNull();
  });
  it("tells the vendor what is missing", () => {
    expect(googleRatingProblem({})).toBe("");
    expect(googleRatingProblem(saved)).toBe("");
    expect(googleRatingProblem({ ...saved, url: "example.com" })).toMatch(/Google Maps/);
    expect(googleRatingProblem({ rating: "4.8" })).toMatch(/all three/);
  });
});

describe("a venue visit", () => {
  it("starts tomorrow, in daytime", () => {
    const range = visitRange(new Date(2026, 11, 31, 23, 0));
    expect(range.min).toBe("2027-01-01");
    expect(range.max > "2027-03-25" && range.max < "2027-04-01").toBe(true);
    expect([VISIT_TIMES[0], VISIT_TIMES.at(-1)]).toEqual(["10:00", "20:00"]);
  });
  it("reads as words", () => {
    expect(visitText({ date: "2027-01-03", time: "11:00" })).toMatch(/Sun.*3 Jan.*2027 at 11:00 am/);
    expect(visitText({ date: "2027-01-03", time: "12:00" })).toMatch(/12:00 pm/);
    expect(visitText(null)).toBe("");
  });
});
