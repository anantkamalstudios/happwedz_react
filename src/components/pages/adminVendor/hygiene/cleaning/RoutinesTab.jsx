// Daily cleaning: each housekeeping person has their own areas and a daily time. It repeats every day by itself.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Empty, Field, Sheet, fmtClock } from "../settings/common";
import { AreaPicker } from "./cleaningForms";
import useSave from "./useSave";
import { minutesText } from "./cleaningUtil";

const DURATIONS = [30, 60, 90, 120, 180, 240];

function RoutineForm({ routine, overview, setOverview, onClose }) {
  const [save, busy, fields, message] = useSave(setOverview, ["employee_id", "area_ids", "start_time", "minutes"]);
  const [v, setV] = useState(
    routine
      ? { employee_id: routine.employee_id, area_ids: routine.area_ids, start_time: routine.start_time, minutes: routine.minutes }
      : { employee_id: overview.staff.find((s) => s.has_whatsapp)?.id || "", area_ids: [], start_time: "08:00", minutes: 60 }
  );
  const set = (patch) => setV((old) => ({ ...old, ...patch }));
  const submit = async (e) => {
    e.preventDefault();
    const body = { ...v, active: true };
    const ok = await save(() =>
      routine ? hygieneApi.put(`cleaning/routines/${routine.id}`, body) : hygieneApi.post(`cleaning/properties/${overview.property.id}/routines`, body)
    );
    if (ok) onClose();
  };
  return (
    <Sheet title={routine ? "Edit daily cleaning" : "Add daily cleaning"} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{message}</Alert>
        <Field label="Who cleans" error={fields.employee_id} htmlFor="hy-rt-who">
          <select id="hy-rt-who" className="hy-select" value={v.employee_id} onChange={(e) => set({ employee_id: e.target.value })}>
            <option value="" disabled>Choose a person</option>
            {overview.staff.map((s) => <option key={s.id} value={s.id} disabled={!s.has_whatsapp}>{s.name}{s.has_whatsapp ? "" : " (no WhatsApp number)"}</option>)}
          </select>
        </Field>
        <Field label="Areas" error={fields.area_ids}><AreaPicker areas={overview.areas} value={v.area_ids} onChange={(area_ids) => set({ area_ids })} /></Field>
        <div className="hy-set-form2">
          <Field label="Every day at" error={fields.start_time} htmlFor="hy-rt-time">
            <input id="hy-rt-time" type="time" className="hy-input" value={v.start_time} onChange={(e) => set({ start_time: e.target.value })} required />
          </Field>
          <Field label="Photos due within" error={fields.minutes} htmlFor="hy-rt-min">
            <select id="hy-rt-min" className="hy-select" value={v.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>
              {[...new Set([...DURATIONS, v.minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{minutesText(m)}</option>)}
            </select>
          </Field>
        </div>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !v.employee_id || !v.area_ids.length}>Save</button>
      </form>
    </Sheet>
  );
}

export default function RoutinesTab({ overview, setOverview, open, go }) {
  const [save, busy, , message] = useSave(setOverview);
  const [form, setForm] = useState(null);
  if (!overview.settings)
    return <Empty title="Check the cleaning rules first" action={<button type="button" className="hy-btn hy-btn-primary" onClick={() => open("rules")}>Open rules</button>} />;
  if (!overview.staff.length)
    return <Empty title="Add your housekeeping staff first" action={<button type="button" className="hy-btn hy-btn-primary" onClick={() => go("people", { new: "1" })}>Add staff</button>} />;
  const areaName = new Map(overview.areas.map((a) => [a.id, a.name]));
  const staffName = new Map(overview.staff.map((s) => [s.id, s.name]));
  const onOff = (r) => {
    const { id, ...body } = r;
    return save(() => hygieneApi.put(`cleaning/routines/${id}`, { ...body, active: !r.active }));
  };
  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <button type="button" className="hy-btn hy-btn-primary" onClick={() => setForm({})}>Add daily cleaning</button>
      </div>
      <Alert>{message}</Alert>
      {overview.routines.length ? (
        <section className="hy-card">
          {overview.routines.map((r) => (
            <div key={r.id} className={`hy-set-item ${r.active ? "" : "hy-clean-off"}`}>
              <div className="hy-set-item-main">
                <div className="hy-set-item-title">{staffName.get(r.employee_id) || "No longer on your staff"}</div>
                <div className="hy-set-item-meta">
                  {r.area_ids.map((a) => areaName.get(a)).filter(Boolean).join(", ")} · every day at {fmtClock(r.start_time)}, photos within {minutesText(r.minutes)}
                  {r.active ? "" : " · Off"}
                </div>
              </div>
              <div className="hy-set-item-side">
                <button type="button" className="hy-btn hy-btn-sm" onClick={() => setForm({ routine: r })}>Edit</button>
                <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => onOff(r)}>{r.active ? "Turn off" : "Turn on"}</button>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <Empty title="No daily cleaning yet">Choose a person, their areas and a time. They get a WhatsApp message with a photo link every day.</Empty>
      )}
      {form ? <RoutineForm routine={form.routine} overview={overview} setOverview={setOverview} onClose={() => setForm(null)} /> : null}
    </>
  );
}
