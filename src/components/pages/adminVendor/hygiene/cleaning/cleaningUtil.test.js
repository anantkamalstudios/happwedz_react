import { describe, expect, it } from "vitest";
import { areaState, minutesText, photoRows, rupees, setupSteps, toggled } from "./cleaningUtil";
import { fitSize } from "../../../../../utils/shrinkPhoto";

const task = (x = {}) => ({ status: "waiting", owner_reason: null, closed: false, late: false, clean_photos: [], photos: [], ...x });

describe("areaState", () => {
  it("is green only when a person marked it clean", () => {
    expect(areaState(task({ status: "clean", closed: true }))).toEqual({ tone: "green", text: "Clean" });
    expect(areaState(task({ status: "with_owner", owner_reason: "person_check" })).tone).toBe("grey");
  });
  it("is red when not clean, given up on, or late without a photo", () => {
    expect(areaState(task({ status: "not_clean" })).tone).toBe("red");
    expect(areaState(task({ status: "with_owner", owner_reason: "not_cleaned" })).tone).toBe("red");
    expect(areaState(task({ late: true }))).toEqual({ tone: "red", text: "Photo missing" });
    expect(areaState(task()).tone).toBe("grey");
  });
});

describe("setupSteps", () => {
  const overview = {
    settings: null,
    areas: [],
    companies: [],
    routines: [],
    whatsapp: { connected: false, templates_approved: 0, templates_total: 7 },
  };
  const done = (o) => setupSteps(o).filter((s) => s.done).map((s) => s.id);
  it("starts with nothing done", () => expect(done(overview)).toEqual([]));
  it("needs the owner's number, or nobody hears about photos to check", () => {
    expect(done({ ...overview, settings: { owner_phone: null } })).toEqual([]);
    expect(done({ ...overview, settings: { owner_phone: "+919876543210" } })).toEqual(["rules"]);
  });
  it("needs a clean photo in every area in use", () => {
    const areas = [{ active: true, photos: [{ id: "p" }] }, { active: true, photos: [] }];
    expect(done({ ...overview, areas })).toEqual([]);
    expect(done({ ...overview, areas: [areas[0], { ...areas[1], active: false }] })).toEqual(["areas"]);
  });
  it("counts daily cleaning or a company with a manager", () => {
    expect(done({ ...overview, companies: [{ active: true, managers: [] }] })).toEqual([]);
    expect(done({ ...overview, companies: [{ active: true, managers: [{ active: true }] }] })).toEqual(["people"]);
    expect(done({ ...overview, routines: [{ active: true }] })).toEqual(["people"]);
  });
  it("needs every message approved", () => {
    expect(done({ ...overview, whatsapp: { connected: true, templates_approved: 6, templates_total: 7 } })).toEqual([]);
    expect(done({ ...overview, whatsapp: { connected: true, templates_approved: 7, templates_total: 7 } })).toEqual(["whatsapp"]);
  });
});

it("photoRows shows the newest photo, and after-photos only once they are sent", () => {
  const p = (id, stage, sent, uploaded_at) => ({ id, stage, sent, uploaded_at, spot_id: "s1" });
  const [row] = photoRows(
    task({
      clean_photos: [{ id: "s1", label: null }],
      photos: [
        p("b1", "before", true, "2027-02-10T05:00:00Z"),
        p("a1", "after", true, "2027-02-10T18:00:00Z"),
        p("a2", "after", true, "2027-02-10T19:00:00Z"),
        p("a3", "after", false, "2027-02-10T20:00:00Z"),
      ],
    })
  );
  expect([row.before.id, row.after.id, row.label]).toEqual(["b1", "a2", ""]);
});

it("small helpers", () => {
  expect(minutesText(120)).toBe("2 hours");
  expect(minutesText(90)).toBe("1 hour 30 min");
  expect(minutesText(15)).toBe("15 min");
  expect(rupees(150000)).toBe("₹1,50,000");
  expect(toggled(["a"], "b", true)).toEqual(["a", "b"]);
  expect(toggled(["a", "b"], "a", false)).toEqual(["b"]);
  expect(fitSize(4000, 3000)).toEqual({ width: 1800, height: 1350 });
  expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
});
