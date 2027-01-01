import { describe, it, expect, vi } from "vitest";
import { sendProgress, sendTemplates, unsentText } from "./sendTemplates";

const list = (statuses, synced_at = null) => ({
  synced_at,
  templates: statuses.map((s, i) => {
    const [status, last_error = null] = s.split("/");
    return { key: `t${i}`, language: "en", status, last_error };
  }),
});
const NONE = list(["not_submitted", "not_submitted", "not_submitted"]);
const noAnswer = () => Object.assign(new Error("timeout of 30000ms exceeded"), { code: "ECONNABORTED", request: {} });
const answer = (status) => Object.assign(new Error("x"), { response: { status, data: {} } });

/** A server whose list goes through `lists` (the last one stays); time moves only in pause(). */
function run({ post, lists, start = NONE, stopped }) {
  let now = 0;
  let reads = 0;
  const seen = [];
  const api = {
    post: vi.fn(post),
    get: vi.fn(async () => {
      const next = lists[Math.min(reads++, lists.length - 1)];
      if (next instanceof Error) throw next;
      return next;
    }),
  };
  const pause = async (ms) => {
    now += ms;
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const done = sendTemplates({ api, start, onList: (l) => seen.push(l), pause, clock: () => now, stopped });
  return { done, api, seen, time: () => now };
}

describe("sendTemplates", () => {
  it("uses the server's own answer when it comes", async () => {
    const all = list(["pending", "pending", "approved"], "2027-01-01");
    const r = run({ post: async () => all, lists: [NONE] });
    expect(await r.done).toEqual({ sent: 3, total: 3 });
    expect(r.seen.at(-1)).toBe(all);
    expect(r.api.post).toHaveBeenCalledTimes(1);
  });

  it("shows each step while the call is still running", async () => {
    let finish;
    const all = list(["pending", "pending", "pending"], "2027-01-01");
    const steps = [list(["pending", "not_submitted", "not_submitted"]), list(["pending", "pending", "not_submitted"])];
    const r = run({ post: () => new Promise((resolve) => { finish = resolve; }), lists: steps });
    await vi.waitFor(() => expect(r.seen.length).toBeGreaterThanOrEqual(2));
    expect(r.seen.slice(0, 2).map((l) => sendProgress(NONE, l).sent)).toEqual([1, 2]);
    finish(all);
    expect(await r.done).toEqual({ sent: 3, total: 3 });
  });

  it.each([["no answer", noAnswer()], ["504", answer(504)]])("keeps going when the call is cut off (%s)", async (_n, err) => {
    const r = run({
      post: async () => { throw err; },
      lists: [list(["pending", "not_submitted", "not_submitted"]), list(["pending", "pending", "not_submitted"]), list(["pending", "pending", "pending"])],
    });
    expect(await r.done).toEqual({ sent: 3, total: 3 });
    expect(r.api.post).toHaveBeenCalledTimes(1);
  });

  it("ends when the server has read the statuses, and counts what did not go", async () => {
    const r = run({
      post: async () => { throw noAnswer(); },
      lists: [list(["pending", "not_submitted/Too many", "not_submitted"]), list(["pending", "not_submitted/Too many", "pending"], "2027-01-01")],
    });
    const result = await r.done;
    expect(result).toEqual({ sent: 2, total: 3 });
    expect(unsentText(result)).toMatch(/^1 of 3 templates could not be sent/);
  });

  it("gives up after 45 quiet seconds instead of waiting for ever", async () => {
    const r = run({ post: async () => { throw noAnswer(); }, lists: [NONE] });
    expect(await r.done).toEqual({ sent: 0, total: 3 });
    expect(r.time()).toBeGreaterThanOrEqual(45000);
    expect(r.time()).toBeLessThan(60000);
  });

  it("throws at once when the server refuses", async () => {
    const err = answer(409);
    const r = run({ post: async () => { throw err; }, lists: [NONE] });
    await expect(r.done).rejects.toBe(err);
    expect(r.api.get).not.toHaveBeenCalled();
  });

  it("throws when nothing can be reached", async () => {
    const err = noAnswer();
    const r = run({ post: async () => { throw err; }, lists: [noAnswer()] });
    await expect(r.done).rejects.toBe(err);
    expect(r.api.get).toHaveBeenCalledTimes(3);
  });

  it("one missed read does not stop it", async () => {
    const r = run({ post: async () => { throw noAnswer(); }, lists: [noAnswer(), list(["pending", "pending", "pending"])] });
    expect(await r.done).toEqual({ sent: 3, total: 3 });
  });

  it("stops reading when the page is left", async () => {
    const r = run({ post: () => new Promise(() => {}), lists: [NONE], stopped: () => true });
    expect(await r.done).toBe(null);
    expect(r.api.get).not.toHaveBeenCalled();
  });
});

describe("sendProgress", () => {
  it("counts only the templates that had to be sent", () => {
    const start = list(["approved", "pending", "rejected", "not_submitted"]);
    expect(sendProgress(start, start)).toEqual({ sent: 0, total: 2 });
    expect(sendProgress(start, list(["approved", "approved", "pending", "rejected"]))).toEqual({ sent: 2, total: 2 });
  });
  it("says nothing when all went", () => expect(unsentText({ sent: 3, total: 3 })).toBe(""));
});
