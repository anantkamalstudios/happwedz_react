// Building blocks every register tab shares (port of OpsPilot
// features/registers/shared.tsx): one labelled form driven by a field list
// (the API's field errors under their field), "View file" / "Attach file",
// Archive, the loading / error / not-a-food-business gate and titled lists.
import React, { useRef, useState } from "react";
import hygieneApi from "../../hygieneApi";
import { errorText, fieldErrors, formError, fmtDay, Loading, ErrorBox } from "../common";

export const FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
export const MAX_BYTES = 10 * 1024 * 1024;
export const TPC_REJECT_ABOVE = 25;
export const FRESH_TPC_MAX = 15;

/** A trimmed text value, or null when empty (the API's optional fields). */
export const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** A number written in a text field ("12,5" too). */
export const isNumberText = (v) => {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  return s === "" || (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) && Number.isFinite(Number(s)));
};
export const numberOrNull = (v) => {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
export const str = (v) => v ?? "";
export const trimmed = (v) => (typeof v === "string" ? v.trim() : "");
/** Today in India (YYYY-MM-DD), the default of the date fields. */
export const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const day = (d) => (d ? fmtDay(d) : "—");

// ---------- API ----------

const base = (propertyId) => `registers/properties/${encodeURIComponent(propertyId)}`;

export const registersApi = {
  list: (propertyId, path, query = "") => hygieneApi.get(`${base(propertyId)}/${path}${query}`),
  /** Add (POST on the property) or edit (PUT on the row). Answers the row ({ id, ... }). */
  save: (propertyId, collection, rowPath, id, body) =>
    id
      ? hygieneApi.put(`registers/${rowPath}/${encodeURIComponent(id)}`, body)
      : hygieneApi.post(`${base(propertyId)}/${collection}`, body),
  batchState: (id, state, note) =>
    hygieneApi.post(`registers/batches/${encodeURIComponent(id)}/state`, { state, ...(note ? { note } : {}) }),
  complaintStatus: (id, status) =>
    hygieneApi.post(`registers/complaints/${encodeURIComponent(id)}/status`, { status }),
  complaintAction: (id, dueOn) =>
    hygieneApi.post(`registers/complaints/${encodeURIComponent(id)}/action`, { due_on: dueOn }),
  equipmentRecord: (equipmentId, body) =>
    hygieneApi.post(`registers/equipment/${encodeURIComponent(equipmentId)}/records`, body),
  attach: (register, id, file) =>
    hygieneApi.upload(
      `registers/${register}/${encodeURIComponent(id)}/file?name=${encodeURIComponent(file.name.slice(0, 200))}`,
      file
    ),
  archive: (register, id) => hygieneApi.post(`registers/${register}/${encodeURIComponent(id)}/archive`),
  filePath: (register, id) => `registers/${register}/${encodeURIComponent(id)}/file`,
};

/** Batch search to a query string (empty values left out). */
export function batchQuery(search) {
  const q = new URLSearchParams();
  Object.entries(search || {}).forEach(([k, v]) => {
    if (typeof v === "string" && v.trim()) q.set(k, v.trim());
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

// ---------- UI ----------

export function Badge({ tone, children }) {
  const cls = { success: "hy-badge-green", warning: "hy-badge-amber", danger: "hy-badge-red" }[tone] || "";
  return <span className={`hy-badge ${cls}`}>{children}</span>;
}

export function LinkButton({ children, onClick, disabled, label, danger }) {
  return (
    <button
      type="button"
      className={`hy-link hy-set-reg-linkbtn${danger ? " is-danger" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      {children}
    </button>
  );
}

/**
 * The form of a register entry. fields: [{ name, label, kind: text|date|number|select|textarea|checkbox|checks,
 * options, hint, maxLength, wide, show(values) }]. save(values, file) returns a promise.
 */
export function RegisterForm({ id, label, fields, initial, submitLabel, save, withFile = false, resetAfter = true, onDone, onCancel }) {
  const [values, setValues] = useState(initial);
  const [file, setFile] = useState(null);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [problem, setProblem] = useState(null);
  const [local, setLocal] = useState({});
  const [done, setDone] = useState(false);
  const visible = fields.filter((f) => !f.show || f.show(values));
  const errors = { ...fieldErrors(error), ...local };
  const formLine = formError(
    error,
    visible.filter((f) => f.kind !== "checkbox").map((f) => f.name)
  );
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setProblem(null);
    setDone(false);
    const bad = Object.fromEntries(
      visible.filter((f) => f.kind === "number" && !isNumberText(values[f.name])).map((f) => [f.name, "Enter a number, for example 12 or 12.5."])
    );
    setLocal(bad);
    if (Object.keys(bad).length > 0) return;
    if (file && file.size > MAX_BYTES) {
      setProblem("The file is larger than 10 MB.");
      return;
    }
    setBusy(true);
    try {
      await save(values, file);
      setDone(true);
      if (resetAfter) {
        setValues(initial);
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
      }
      onDone?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-label={label}>
      <div className="hy-set-form2">
        {visible.map((f) => {
          const fid = `${id}-${f.name}`;
          const value = values[f.name];
          const err = errors[f.name];
          const wide = f.wide || f.kind === "textarea" || f.kind === "checks" ? "hy-set-span" : "";
          if (f.kind === "checkbox") {
            return (
              <div key={f.name} className={`hy-field ${wide}`}>
                <label className="hy-set-toggle" htmlFor={fid}>
                  <input id={fid} type="checkbox" checked={value === true} onChange={(e) => set(f.name, e.target.checked)} />
                  <span style={{ fontWeight: 600 }}>{f.label}</span>
                </label>
                {err ? <div className="hy-field-error">{err}</div> : null}
              </div>
            );
          }
          if (f.kind === "checks") {
            const chosen = Array.isArray(value) ? value : [];
            return (
              <fieldset key={f.name} className="hy-field hy-set-span">
                <legend className="hy-label">{f.label}</legend>
                {f.hint ? <div className="hy-muted hy-small">{f.hint}</div> : null}
                <div className="hy-set-reg-checks">
                  {(f.options || []).map((o) => (
                    <label key={o.value} className="hy-set-toggle">
                      <input
                        type="checkbox"
                        checked={chosen.includes(o.value)}
                        onChange={(e) => set(f.name, e.target.checked ? [...chosen, o.value] : chosen.filter((c) => c !== o.value))}
                      />
                      <span>{o.label}</span>
                    </label>
                  ))}
                </div>
                {err ? <div className="hy-field-error">{err}</div> : null}
              </fieldset>
            );
          }
          return (
            <div key={f.name} className={`hy-field ${wide}`}>
              <label className="hy-label" htmlFor={fid}>{f.label}</label>
              {f.kind === "select" ? (
                <select id={fid} className="hy-select" value={typeof value === "string" ? value : ""} onChange={(e) => set(f.name, e.target.value)}>
                  {(f.options || []).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              ) : f.kind === "textarea" ? (
                <textarea
                  id={fid}
                  rows={3}
                  className="hy-textarea"
                  maxLength={f.maxLength}
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              ) : (
                <input
                  id={fid}
                  className="hy-input"
                  type={f.kind === "date" ? "date" : "text"}
                  inputMode={f.kind === "number" ? "decimal" : undefined}
                  maxLength={f.maxLength}
                  value={typeof value === "string" ? value : ""}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              )}
              {f.hint ? <div className="hy-muted hy-small" style={{ marginTop: 4 }}>{f.hint}</div> : null}
              {err ? <div className="hy-field-error">{err}</div> : null}
            </div>
          );
        })}
        {withFile ? (
          <div className="hy-field hy-set-span">
            <label className="hy-label" htmlFor={`${id}-file`}>Attach a file (optional)</label>
            <input
              id={`${id}-file`}
              ref={fileRef}
              type="file"
              className="hy-input"
              accept={FILE_TYPES}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <div className="hy-muted hy-small" style={{ marginTop: 4 }}>PDF, JPEG, PNG or WebP, up to 10 MB. Once attached, a file is kept.</div>
          </div>
        ) : null}
      </div>
      {problem ? <div className="hy-alert">{problem}</div> : null}
      {formLine ? <div className="hy-alert">{formLine}</div> : null}
      {done && !busy ? <div className="hy-set-success">Saved.</div> : null}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button type="button" className="hy-btn" onClick={onCancel}>Cancel</button>
        ) : null}
      </div>
    </form>
  );
}

/** "View file" when the entry has one; otherwise "Attach file". */
export function FileCell({ register, id, hasFile, name, canEdit = true, onChanged }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  async function view() {
    setProblem(null);
    // Opened first so the browser does not block it as a pop-up.
    const w = window.open("", "_blank");
    try {
      const url = await hygieneApi.blobUrl(registersApi.filePath(register, id));
      if (w) w.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      if (w) w.close();
      setProblem(errorText(err, "Could not open the file."));
    }
  }

  if (hasFile) {
    return (
      <span className="hy-set-reg-cell">
        <LinkButton onClick={view} label={`View the file of ${name}`}>View file</LinkButton>
        {problem ? <span className="hy-field-error">{problem}</span> : null}
      </span>
    );
  }
  if (!canEdit) return null;
  return (
    <span className="hy-set-reg-cell">
      <input
        ref={inputRef}
        type="file"
        accept={FILE_TYPES}
        hidden
        aria-label={`Attach a file to ${name}`}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setProblem(null);
          if (f.size > MAX_BYTES) {
            setProblem("The file is larger than 10 MB.");
            return;
          }
          setBusy(true);
          try {
            await registersApi.attach(register, id, f);
            onChanged?.();
          } catch (err) {
            setProblem(errorText(err));
          } finally {
            setBusy(false);
          }
        }}
      />
      <LinkButton onClick={() => inputRef.current?.click()} disabled={busy} label={`Attach a file to ${name}`}>
        {busy ? "Uploading…" : "Attach file"}
      </LinkButton>
      {problem ? <span className="hy-field-error">{problem}</span> : null}
    </span>
  );
}

/** Archive, after asking. */
export function ArchiveButton({ register, id, name, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <span className="hy-set-reg-cell">
      <LinkButton
        danger
        disabled={busy}
        label={`Archive ${name}`}
        onClick={async () => {
          if (!window.confirm(`Archive ${name}? It stays in the history but no longer counts as current.`)) return;
          setBusy(true);
          setError(null);
          try {
            await registersApi.archive(register, id);
            onChanged?.();
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Archiving…" : "Archive"}
      </LinkButton>
      {error ? <span className="hy-field-error">{errorText(error)}</span> : null}
    </span>
  );
}

/** Loading / error / not-a-food-business gate for a register's list. */
export function Gate({ q, children }) {
  if (q.loading && q.data === undefined) return <Loading />;
  if (q.error && q.data === undefined) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (!q.data) return <Loading />;
  if (!q.data.food_business) return <div className="hy-note">The registers are for food businesses.</div>;
  return children(q.data);
}

/** A titled list of entries (or the empty line). */
export function EntryList({ title, empty, count, children }) {
  return (
    <section className="hy-card hy-set-reg-list" aria-label={title}>
      <h3 className="hy-set-h3">{title}</h3>
      {count === 0 ? <p className="hy-muted hy-small" style={{ margin: 0 }}>{empty}</p> : <ul className="hy-list">{children}</ul>}
    </section>
  );
}

/** An "Add …" form folded under its title. */
export function AddPanel({ title, children, open }) {
  return (
    <details className="hy-card hy-set-reg-panel" open={open || undefined}>
      <summary>{title}</summary>
      <div style={{ marginTop: 12 }}>{children}</div>
    </details>
  );
}

const DUE_TONE = { valid: "success", due_soon: "warning", overdue: "danger" };

/** "Valid until 12 Mar 2027" / "Due soon: …" / "Overdue since …" as a badge. */
export function DueBadge({ status, label }) {
  if (!status || !status.due_on) return null;
  const date = day(status.due_on);
  const t =
    status.state === "overdue" ? `Overdue since ${date}` : status.state === "due_soon" ? `Due soon: ${date}` : `Valid until ${date}`;
  return <Badge tone={DUE_TONE[status.state]}>{label ? `${label}: ${t}` : t}</Badge>;
}

/** A list row: title line, details, actions and an optional inline form. */
export function Row({ children }) {
  return <li className="hy-set-reg-row">{children}</li>;
}

export function Actions({ children }) {
  return <div className="hy-set-reg-actions">{children}</div>;
}

export function InlineBox({ children }) {
  return <div className="hy-set-reg-box">{children}</div>;
}

export { errorText };
