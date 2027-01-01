import { describe, expect, it } from "vitest";
import { templateNames } from "./templateNames";

describe("templateNames", () => {
  it("lists every template once, the checklist ones first", () => {
    const rows = ["cleanliness_clean_now", "kitchenkamal_staff_welcome"].flatMap((key) => ["en", "hi", "mr"].map((language) => ({ key, language })));
    expect(templateNames(rows)).toEqual([
      ["kitchenkamal_staff_welcome", "Staff welcome"],
      ["cleanliness_clean_now", "Venue cleaning: please clean now"],
    ]);
  });

  it("never hides a template it has no name for", () => {
    expect(templateNames([{ key: "something_new", language: "en" }])).toEqual([["something_new", "Something new"]]);
  });
});
