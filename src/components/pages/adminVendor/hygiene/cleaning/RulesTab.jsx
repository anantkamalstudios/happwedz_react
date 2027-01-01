// The cleaning rules of a venue: deadline, reminders, quiet hours and who is told. Starting values from the client.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Field, Success } from "../settings/common";
import { LanguageSelect } from "./cleaningForms";
import useSave from "./useSave";
import { DEFAULT_RULES, minutesText } from "./cleaningUtil";

const pick = (list, value) => [...new Set([...list, value])].sort((a, b) => a - b);

export default function RulesTab({ overview, setOverview }) {
  const [v, setV] = useState(overview.settings || DEFAULT_RULES);
  const [save, busy, fields, message, reset] = useSave(setOverview, Object.keys(DEFAULT_RULES));
  const [saved, setSaved] = useState(false);
  const set = (patch) => {
    setSaved(false);
    reset();
    setV((old) => ({ ...old, ...patch }));
  };
  const submit = async (e) => {
    e.preventDefault();
    setSaved(
      await save(() =>
        hygieneApi.put(`cleaning/properties/${overview.property.id}/settings`, { ...v, owner_phone: (v.owner_phone || "").trim() || null })
      )
    );
  };
  const number = (key, label, list, text, hint) => (
    <Field label={label} error={fields[key]} hint={hint} htmlFor={`hy-rule-${key}`}>
      <select id={`hy-rule-${key}`} className="hy-select" value={v[key]} onChange={(e) => set({ [key]: Number(e.target.value) })}>
        {pick(list, v[key]).map((n) => <option key={n} value={n}>{text(n)}</option>)}
      </select>
    </Field>
  );
  return (
    <form className="hy-card" onSubmit={submit}>
      <h2 className="hy-set-h3">Cleaning rules</h2>
      <Alert>{message}</Alert>
      <Success>{saved ? "Saved." : null}</Success>
      <div className="hy-set-form2">
        {number("deadline_minutes", "Areas must be clean within", [30, 60, 90, 120, 180, 240, 360], (n) => `${minutesText(n)} after the event`)}
        {number("reminder_minutes", "Time between reminders", [5, 10, 15, 30, 60], minutesText)}
        {number("max_reminders", "Reminders before you are told", [1, 2, 3, 4, 5, 6, 8, 10], String)}
        <Field label="Supervisor (told before you, for daily cleaning)" error={fields.supervisor_employee_id} htmlFor="hy-rule-sup">
          <select id="hy-rule-sup" className="hy-select" value={v.supervisor_employee_id || ""} onChange={(e) => set({ supervisor_employee_id: e.target.value || null })}>
            <option value="">No supervisor</option>
            {overview.staff.map((s) => <option key={s.id} value={s.id} disabled={!s.has_whatsapp}>{s.name}{s.has_whatsapp ? "" : " (no WhatsApp number)"}</option>)}
          </select>
        </Field>
        <Field label="No daily cleaning messages from" error={fields.quiet_from} htmlFor="hy-rule-qf">
          <input id="hy-rule-qf" type="time" className="hy-input" value={v.quiet_from} onChange={(e) => set({ quiet_from: e.target.value })} required />
        </Field>
        <Field label="until" error={fields.quiet_to} htmlFor="hy-rule-qt">
          <input id="hy-rule-qt" type="time" className="hy-input" value={v.quiet_to} onChange={(e) => set({ quiet_to: e.target.value })} required />
        </Field>
        <Field label="Your WhatsApp number" error={fields.owner_phone} hint="You are told here when photos wait for you or an area is not cleaned." htmlFor="hy-rule-phone">
          <input id="hy-rule-phone" className="hy-input" type="tel" inputMode="tel" value={v.owner_phone || ""} onChange={(e) => set({ owner_phone: e.target.value })} placeholder="98765 43210" />
        </Field>
        <Field label="Language of your messages" error={fields.owner_language} htmlFor="hy-rule-lang">
          <LanguageSelect id="hy-rule-lang" value={v.owner_language} onChange={(owner_language) => set({ owner_language })} />
        </Field>
      </div>
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save rules"}</button>
    </form>
  );
}
