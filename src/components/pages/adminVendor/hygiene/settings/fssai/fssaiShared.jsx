// Shared bits of the FSSAI settings screens (licence & documents, inspections & notices).
import React, { useState } from "react";
import { hygieneApi, errorText, readBlobError } from "../common";

/**
 * Open a stored file (it needs the login header) in a new tab; falls back to
 * downloading it when the browser blocks the new tab.
 */
export function ViewFileButton({ path, name = "file", label = "View file", className = "hy-link" }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const w = window.open("", "_blank");
          try {
            const url = await hygieneApi.blobUrl(path);
            if (w) {
              w.location.href = url;
              setTimeout(() => URL.revokeObjectURL(url), 60000);
            } else {
              URL.revokeObjectURL(url);
              await hygieneApi.download(path, name);
            }
          } catch (e) {
            if (w) w.close();
            setErr(errorText(await readBlobError(e), "Could not open the file."));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening…" : label}
      </button>
      {err ? <span className="hy-field-error" role="alert">{err}</span> : null}
    </>
  );
}

/** "2 of 3 fixed · 5 days left" with a red badge when the deadline is near and items are open. */
export function NoticeProgressLine({ notice }) {
  const { fixed, total, days_left: daysLeft, red } = notice.progress || {};
  let badge;
  if (notice.status === "closed") badge = <span className="hy-badge hy-badge-green">Closed</span>;
  else {
    const cls = red ? "hy-badge-red" : fixed === total ? "hy-badge-green" : "";
    let text;
    if (daysLeft < 0) text = `${-daysLeft} ${-daysLeft === 1 ? "day" : "days"} past the deadline`;
    else if (daysLeft === 0) text = "Due today";
    else text = `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
    badge = <span className={`hy-badge ${cls}`}>{text}</span>;
  }
  return (
    <span className="hy-set-inline hy-small">
      <span>{fixed} of {total} fixed</span>
      {badge}
    </span>
  );
}

/** A labelled text area with hint and error. */
export function AreaField({ id, label, hint, error, rows = 3, value, onChange, maxLength }) {
  return (
    <div className="hy-field">
      <label className="hy-label" htmlFor={id}>{label}</label>
      {hint ? <div className="hy-muted hy-small" style={{ marginBottom: 4 }}>{hint}</div> : null}
      <textarea
        id={id}
        rows={rows}
        maxLength={maxLength}
        className="hy-textarea hy-set-fs-textarea"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <div className="hy-field-error">{error}</div> : null}
    </div>
  );
}

/** A labelled input with hint and error (any input type). */
export function InputField({ id, label, hint, error, ...rest }) {
  return (
    <div className="hy-field">
      <label className="hy-label" htmlFor={id}>{label}</label>
      <input id={id} className="hy-input" {...rest} />
      {hint ? <div className="hy-muted hy-small" style={{ marginTop: 4 }}>{hint}</div> : null}
      {error ? <div className="hy-field-error">{error}</div> : null}
    </div>
  );
}
