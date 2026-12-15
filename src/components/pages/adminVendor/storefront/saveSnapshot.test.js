import { describe, expect, it } from "vitest";
import { snapshotKey } from "./saveSnapshot";

describe("snapshotKey", () => {
  it("ignores key order", () => {
    expect(snapshotKey({ a: 1, b: { c: 2, d: 3 } })).toBe(snapshotKey({ b: { d: 3, c: 2 }, a: 1 }));
  });

  it("sees a changed value, an added key and a reordered list", () => {
    const base = snapshotKey({ attributes: { city: "Pune" }, media: ["a", "b"] });
    expect(snapshotKey({ attributes: { city: "Nashik" }, media: ["a", "b"] })).not.toBe(base);
    expect(snapshotKey({ attributes: { city: "Pune", pin: "411001" }, media: ["a", "b"] })).not.toBe(base);
    expect(snapshotKey({ attributes: { city: "Pune" }, media: ["b", "a"] })).not.toBe(base);
  });

  it("treats undefined keys and functions as absent", () => {
    expect(snapshotKey({ a: 1, b: undefined, f: () => 1 })).toBe(snapshotKey({ a: 1 }));
  });

  it("compares files by name, size and date, not identity", () => {
    const one = new File(["abc"], "logo.png", { lastModified: 5 });
    const same = new File(["abc"], "logo.png", { lastModified: 5 });
    const other = new File(["abcd"], "logo.png", { lastModified: 5 });
    expect(snapshotKey({ logo: one })).toBe(snapshotKey({ logo: same }));
    expect(snapshotKey({ logo: one })).not.toBe(snapshotKey({ logo: other }));
  });

  it("survives a circular reference", () => {
    const a = { name: "x" };
    a.self = a;
    expect(() => snapshotKey(a)).not.toThrow();
  });
});
