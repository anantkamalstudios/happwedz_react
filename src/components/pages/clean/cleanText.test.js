import { describe, expect, it } from "vitest";
import { LANGUAGES, TEXT, problemKey, readyAreas, textOf } from "./cleanText";

const blanks = (s) => (s.match(/\{\w+\}/g) || []).sort();

describe("words", () => {
  it.each(LANGUAGES.map(([id]) => id))("%s has every sentence with the same blanks as English", (id) => {
    expect(Object.keys(TEXT[id]).sort()).toEqual(Object.keys(TEXT.en).sort());
    for (const key of Object.keys(TEXT.en)) expect([key, blanks(TEXT[id][key])]).toEqual([key, blanks(TEXT.en[key])]);
  });
  it("fills the blanks, and falls back to English", () => {
    expect(textOf("en")("hello", { name: "Ramesh" })).toBe("Hi Ramesh");
    expect(textOf("ta")("retry")).toBe("Try again");
  });
});

it("problemKey says why the link or a photo was refused", () => {
  const err = (status, data) => ({ response: { status, data } });
  expect(problemKey({})).toBe("offline");
  expect(problemKey(err(410, { error: { details: { reason: "closed" } } }))).toBe("completed");
  expect(problemKey(err(410, { error: { details: { reason: "cancelled" } } }))).toBe("cancelled");
  expect(problemKey(err(410, { error: { details: { reason: "expired" } } }))).toBe("expired");
  expect(problemKey(err(404))).toBe("wrong");
  expect(problemKey(err(502))).toBe("failed");
  expect(problemKey(err(400, {}))).toBe(null);
});

it("readyAreas needs every view, with at least one new photo", () => {
  const area = (...after) => ({ closed: false, views: after.map((a) => ({ after: a })) });
  const tasks = [area("ready", "ready"), area("ready", "none"), area("sent"), area("clean", "ready"), area("again"), { ...area("ready"), closed: true }];
  expect(readyAreas({ tasks })).toEqual([tasks[0], tasks[3]]);
});
