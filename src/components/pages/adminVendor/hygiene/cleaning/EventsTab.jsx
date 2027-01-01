// Events: book a caterer or decorator for a date with the areas they use, and the events booked so far.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Empty, Field, Loaded, Sheet, addDays, fieldErrors, formError, useAction, useLoad } from "../settings/common";
import { JobCard } from "./Board";
import { AreaPicker } from "./cleaningForms";
import JobSheet from "./JobSheet";
import { COMPANY_TYPES, minutesText } from "./cleaningUtil";

const SHIFTS = {
  Morning: ["09:00", "15:00"],
  Evening: ["17:00", "23:00"],
  "Full day": ["09:00", "23:00"],
};
const SHOWN = ["company_id", "manager_id", "date", "start_time", "end_time", "area_ids", "note"];

function BookForm({ overview, onClose, onBooked }) {
  const [run, busy, error] = useAction();
  const companies = overview.companies.filter((c) => c.active && c.managers.some((m) => m.active));
  const [v, setV] = useState({
    company_id: companies[0]?.id || "",
    manager_id: companies[0]?.managers.find((m) => m.active)?.id || "",
    date: overview.today,
    shift: "Evening",
    start_time: SHIFTS.Evening[0],
    end_time: SHIFTS.Evening[1],
    area_ids: [],
    note: "",
  });
  const set = (patch) => setV((old) => ({ ...old, ...patch }));
  const errors = error ? fieldErrors(error) : {};
  const managers = companies.find((c) => c.id === v.company_id)?.managers.filter((m) => m.active) || [];
  const submit = (e) => {
    e.preventDefault();
    run(() => hygieneApi.post(`cleaning/properties/${overview.property.id}/events`, { ...v, note: v.note.trim() || null })).then(onBooked, () => {});
  };
  return (
    <Sheet title="Book an event" onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{formError(error, SHOWN)}</Alert>
        <div className="hy-set-form2">
          <Field label="Caterer or decorator" error={errors.company_id} htmlFor="hy-ev-company">
            <select
              id="hy-ev-company"
              className="hy-select"
              value={v.company_id}
              onChange={(e) => {
                const c = companies.find((x) => x.id === e.target.value);
                set({ company_id: c.id, manager_id: c.managers.find((m) => m.active).id });
              }}
            >
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name} ({COMPANY_TYPES[c.type]})</option>)}
            </select>
          </Field>
          <Field label="Manager" error={errors.manager_id} htmlFor="hy-ev-manager">
            <select id="hy-ev-manager" className="hy-select" value={v.manager_id} onChange={(e) => set({ manager_id: e.target.value })}>
              {managers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Date" error={errors.date} htmlFor="hy-ev-date">
            <input id="hy-ev-date" type="date" className="hy-input" min={overview.today} value={v.date} onChange={(e) => set({ date: e.target.value })} required />
          </Field>
          <Field label="Shift" htmlFor="hy-ev-shift">
            <select id="hy-ev-shift" className="hy-select" value={v.shift} onChange={(e) => set({ shift: e.target.value, start_time: SHIFTS[e.target.value][0], end_time: SHIFTS[e.target.value][1] })}>
              {Object.keys(SHIFTS).map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Starts at" error={errors.start_time} htmlFor="hy-ev-start">
            <input id="hy-ev-start" type="time" className="hy-input" value={v.start_time} onChange={(e) => set({ start_time: e.target.value })} required />
          </Field>
          <Field label="Ends at" error={errors.end_time} htmlFor="hy-ev-end" hint={v.end_time <= v.start_time ? "Ends the next day." : null}>
            <input id="hy-ev-end" type="time" className="hy-input" value={v.end_time} onChange={(e) => set({ end_time: e.target.value })} required />
          </Field>
        </div>
        <Field label="Areas they will use" error={errors.area_ids}>
          <AreaPicker areas={overview.areas} value={v.area_ids} onChange={(area_ids) => set({ area_ids })} />
        </Field>
        <Field label="Note for your team (optional)" error={errors.note} htmlFor="hy-ev-note">
          <input id="hy-ev-note" className="hy-input" maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <p className="hy-muted hy-small">
          The manager gets a WhatsApp message now and a photo link after the event. Photos are due {minutesText(overview.settings.deadline_minutes)} after it ends.
        </p>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !v.area_ids.length}>{busy ? "Booking…" : "Book and send message"}</button>
      </form>
    </Sheet>
  );
}

export default function EventsTab({ overview, reload, open }) {
  const { property, today } = overview;
  const [past, setPast] = useState(false);
  const q = useLoad(
    () => hygieneApi.get(`cleaning/properties/${property.id}/jobs`, past ? { kind: "event", to: addDays(today, -1) } : { kind: "event", from: today }),
    [property.id, past, today]
  );
  const [booking, setBooking] = useState(false);
  const [openId, setOpenId] = useState(null);
  const missing = !overview.settings
    ? ["rules", "Check the cleaning rules first."]
    : !overview.areas.some((a) => a.active && a.photos.length)
      ? ["areas", "Add an area with a clean photo first."]
      : !overview.companies.some((c) => c.active && c.managers.some((m) => m.active))
        ? ["companies", "Add a caterer or decorator with a manager first."]
        : null;
  const changed = () => {
    q.reload(true);
    reload();
  };
  return (
    <>
      {missing ? (
        <div className="hy-note">{missing[1]} <button type="button" className="hy-link" onClick={() => open(missing[0])}>Open</button></div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <button type="button" className="hy-btn hy-btn-primary" onClick={() => setBooking(true)}>Book an event</button>
        </div>
      )}
      <div className="hy-set-inline" style={{ marginBottom: 12 }}>
        <button type="button" className={`hy-set-tab ${past ? "" : "is-active"}`} onClick={() => setPast(false)}>Today and later</button>
        <button type="button" className={`hy-set-tab ${past ? "is-active" : ""}`} onClick={() => setPast(true)}>Past</button>
      </div>
      <Loaded q={q}>
        {(jobs) =>
          jobs.length ? (
            <div className="hy-clean-grid">
              {(past ? jobs : [...jobs].reverse()).map((j) => <JobCard key={j.id} job={j} zone={property.time_zone} onOpen={setOpenId} />)}
            </div>
          ) : (
            <Empty title={past ? "No past events" : "No events booked"} />
          )
        }
      </Loaded>
      {booking ? (
        <BookForm
          overview={overview}
          onClose={() => setBooking(false)}
          onBooked={(job) => {
            setBooking(false);
            setPast(false);
            setOpenId(job.id);
            changed();
          }}
        />
      ) : null}
      {openId ? <JobSheet jobId={openId} zone={property.time_zone} onClose={() => setOpenId(null)} onChanged={changed} /> : null}
    </>
  );
}
