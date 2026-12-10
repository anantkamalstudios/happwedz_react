// Settings → Retention: how long photos and files sent on WhatsApp are kept.
// HygieneTrack: GET settings/retention, PUT settings/retention { retention_months }.
import React, { useState } from "react";
import { hygieneApi, useLoad, Loaded, PageHead, Alert, Note, Success, errorText } from "./common";

const DEFAULT_RETENTION = 24;

function RetentionForm({ retention, onSaved }) {
  const [months, setMonths] = useState(retention.retention_months);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const shorter = months < retention.retention_months;

  const submit = async (e) => {
    e.preventDefault();
    if (shorter && !window.confirm("Older photos and files start being deleted within the hour. This cannot be undone. Save?")) return;
    setSaved(false);
    setBusy(true);
    setError(null);
    try {
      onSaved(await hygieneApi.put("settings/retention", { retention_months: months }));
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="hy-card">
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="hy-label">Keep photos and files for</legend>
        {retention.fssai_minimum != null ? (
          <p className="hy-muted hy-small" style={{ margin: "0 0 4px" }}>A food business keeps its records at least {retention.fssai_minimum} months (FSSAI).</p>
        ) : null}
        {retention.choices.map((m) => (
          <label key={m} className="hy-set-toggle">
            <input
              type="radio"
              name="retention-months"
              checked={months === m}
              onChange={() => {
                setMonths(m);
                setSaved(false);
              }}
            />
            <span>{m === DEFAULT_RETENTION ? `${m} months (default)` : `${m} months`}</span>
          </label>
        ))}
      </fieldset>
      {shorter ? <Note>With a shorter time, older photos and files start being deleted within the hour. This cannot be undone.</Note> : null}
      {error ? <Alert>{errorText(error)}</Alert> : null}
      {saved && !busy ? <Success>Saved.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || months === retention.retention_months}>
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

export default function RetentionSettings({ back }) {
  const q = useLoad(() => hygieneApi.get("settings/retention"), []);
  return (
    <>
      <PageHead title="Retention" onBack={back} backLabel="Settings" />
      <div style={{ maxWidth: 680 }}>
        <p className="hy-muted hy-small">
          Photos and files your team sends on WhatsApp are kept for the time you choose. After that the photo or file is deleted and the
          checklist keeps a note “photo removed by retention”.
        </p>
        <p className="hy-muted hy-small">
          The answers, the times, shared locations and the record of each photo (when it arrived and its size) are kept. Saved PDF reports
          older than that are deleted too; downloading the report again makes a new one.
        </p>
        <Loaded q={q}>
          {(r) => (
            <>
              <RetentionForm key={r.retention_months} retention={r} onSaved={q.setData} />
              <p className="hy-small" role="status">
                {r.removed_so_far === 0
                  ? "No photos or files have been removed by retention yet."
                  : `${r.removed_so_far} ${r.removed_so_far === 1 ? "photo or file" : "photos or files"} removed by retention so far.`}
              </p>
            </>
          )}
        </Loaded>
      </div>
    </>
  );
}
