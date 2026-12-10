// Settings → Notifications: per venue, the daily summary's time and who gets
// it; and which SOPs send a submission summary (changed in each SOP).
// HygieneTrack: GET settings/notifications,
// PUT settings/notifications/properties/:propertyId { daily_summary_time, recipient_user_ids }.
import React, { useState } from "react";
import { hygieneApi, useLoad, Loaded, PageHead, Field, Alert, Empty, errorText, fieldErrors } from "./common";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ROLES = { owner: "Owner", general_manager: "General Manager", department_head: "Department Head", auditor: "Auditor", employee: "Staff" };

function DailySummaryForm({ property, several, onSaved }) {
  const [time, setTime] = useState(property.daily_summary_time);
  const [mode, setMode] = useState(property.recipient_user_ids === null ? "default" : "chosen");
  const [chosen, setChosen] = useState(
    property.recipient_user_ids ?? property.candidates.filter((c) => c.receives).map((c) => c.user_id)
  );
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const server = fieldErrors(error);
  const prefix = `notif-${property.id}`;
  const peopleError = server.recipient_user_ids;

  const submit = async (e) => {
    e.preventDefault();
    if (!TIME_PATTERN.test(time)) {
      setProblem("Enter a time like 21:00.");
      return;
    }
    setProblem(null);
    setSaved(false);
    setBusy(true);
    setError(null);
    try {
      const data = await hygieneApi.put(`settings/notifications/properties/${encodeURIComponent(property.id)}`, {
        daily_summary_time: time,
        recipient_user_ids: mode === "default" ? null : chosen,
      });
      onSaved(data);
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={submit}>
      {error && Object.keys(server).length === 0 ? <Alert>{errorText(error)}</Alert> : null}
      <Field label="Time" htmlFor={`${prefix}-time`} hint={`Venue time (${property.time_zone}).`} error={problem || server.daily_summary_time}>
        <input id={`${prefix}-time`} type="time" step={60} className="hy-input" style={{ maxWidth: 200 }} value={time} onChange={(e) => setTime(e.target.value)} />
      </Field>
      <fieldset style={{ border: 0, padding: 0, margin: "0 0 12px" }}>
        <legend className="hy-label">Who receives it</legend>
        {[
          ["default", "Every owner and this venue's General Managers (default)"],
          ["chosen", "Only the people I choose"],
        ].map(([m, label]) => (
          <label key={m} className="hy-set-toggle">
            <input type="radio" name={`${prefix}-mode`} checked={mode === m} onChange={() => setMode(m)} />
            <span>{label}</span>
          </label>
        ))}
        {mode === "chosen" ? (
          property.candidates.length === 0 ? (
            <p className="hy-muted hy-small">There is nobody to choose yet: add a General Manager under Staff.</p>
          ) : (
            <ul className="hy-list hy-set-panel" style={{ marginLeft: 28, padding: "2px 12px" }}>
              {property.candidates.map((c) => (
                <li key={c.user_id}>
                  <label className="hy-set-toggle">
                    <input
                      type="checkbox"
                      checked={chosen.includes(c.user_id)}
                      onChange={(e) => setChosen((list) => (e.target.checked ? [...list, c.user_id] : list.filter((id) => id !== c.user_id)))}
                    />
                    <span style={{ wordBreak: "break-word" }}>{c.full_name} · {ROLES[c.role] || c.role}</span>
                  </label>
                </li>
              ))}
            </ul>
          )
        ) : null}
        {mode === "chosen" && chosen.length === 0 && property.candidates.length > 0 ? (
          <p className="hy-muted hy-small">Nobody is chosen: this venue's daily summary goes to no one.</p>
        ) : null}
        {peopleError ? <div className="hy-field-error">{peopleError}</div> : null}
      </fieldset>
      {several ? <p className="hy-muted hy-small">With several venues, owners get one combined summary of every venue instead.</p> : null}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
        <span role="status" className="hy-small" style={{ color: "var(--hy-green)" }}>{saved && !busy ? "Saved." : ""}</span>
      </div>
    </form>
  );
}

export default function NotificationsSettings({ back, open, go }) {
  const q = useLoad(() => hygieneApi.get("settings/notifications"), []);
  const replaceProperty = (p) => q.setData((old) => (old ? { ...old, properties: old.properties.map((x) => (x.id === p.id ? p : x)) } : old));
  return (
    <>
      <PageHead
        title="Notifications"
        subtitle="The daily summary of each venue, and which checklists send a summary when they are submitted. Critical alerts are set in Escalation rules."
        onBack={back}
        backLabel="Settings"
      />
      <Loaded q={q}>
        {({ properties, sops }) => (
          <>
            <h3 className="hy-set-h3">Daily summary</h3>
            <p className="hy-muted hy-small">Each person chooses WhatsApp, in the app or email in My notifications. WhatsApp messaging powered by Wapzio.</p>
            {properties.length === 0 ? (
              <Empty title="Add a venue first" action={<button type="button" className="hy-btn" onClick={() => go("properties")}>Venues &amp; areas</button>} />
            ) : (
              properties.map((p) => (
                <section key={p.id} className="hy-card" aria-label={p.name}>
                  <div className="hy-set-head-row" style={{ alignItems: "center", marginBottom: 10 }}>
                    <h4 className="hy-set-h3" style={{ margin: 0, wordBreak: "break-word" }}>{p.name}</h4>
                    <span className="hy-muted hy-small">{p.saved ? "Your settings" : "Using the defaults"}</span>
                  </div>
                  <DailySummaryForm
                    key={`${p.daily_summary_time}:${String(p.recipient_user_ids)}`}
                    property={p}
                    several={properties.length > 1}
                    onSaved={replaceProperty}
                  />
                </section>
              ))
            )}
            <p className="hy-small" style={{ marginBottom: 20 }}>
              <button type="button" className="hy-link" onClick={() => open("my-notifications")}>Choose your own channels in My notifications</button>
            </p>

            <h3 className="hy-set-h3">Submission summaries</h3>
            <p className="hy-muted hy-small">
              When a checklist is submitted, a short summary (compliant items, problems, photos, who submitted it and when) goes to the
              department's Head, with a link to the full report. It is on by default for checklists with a critical item; change it in each SOP.
            </p>
            {sops.length === 0 ? (
              <Empty>No SOPs yet.</Empty>
            ) : (
              <div className="hy-card">
                <ul className="hy-list">
                  {sops.map((sop) => (
                    <li key={sop.id} className="hy-set-item">
                      <div className="hy-set-item-main hy-set-inline">
                        <button type="button" className="hy-link" style={{ textAlign: "left" }} onClick={() => go("sops", { id: sop.id })}>{sop.name}</button>
                        {sop.has_critical ? <span className="hy-badge hy-badge-amber">Has a critical item</span> : null}
                      </div>
                      <span className="hy-small">
                        {sop.submission_summary ? "On" : "Off"} ({sop.is_default ? "default" : "chosen"})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </Loaded>
    </>
  );
}
