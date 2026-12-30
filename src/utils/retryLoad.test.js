import { describe, it, expect, vi } from "vitest";
import { retryLoad } from "./retryLoad";

const failing = (times, error) => {
  let calls = 0;
  return vi.fn(async () => {
    calls += 1;
    if (calls <= times) throw error;
    return "loaded";
  });
};
const wait = vi.fn(async () => {});

describe("retryLoad", () => {
  it("gets there when the first tries fail", async () => {
    for (const error of [new Error("Network Error"), { response: { status: 502 } }, { response: { status: 429 } }]) {
      const load = failing(2, error);
      expect(await retryLoad(load, { wait })).toBe("loaded");
      expect(load).toHaveBeenCalledTimes(3);
    }
  });
  it("gives up after three tries", async () => {
    const load = failing(9, new Error("Network Error"));
    await expect(retryLoad(load, { wait })).rejects.toThrow("Network Error");
    expect(load).toHaveBeenCalledTimes(3);
  });
  it("does not repeat a request the server refused", async () => {
    const load = failing(9, { response: { status: 403 } });
    await expect(retryLoad(load, { wait })).rejects.toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
