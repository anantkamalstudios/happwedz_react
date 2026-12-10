// Hygiene → Settings → Inspections & notices → one Improvement Notice. As
// printed (number, date, deadline, officer, the file), "X of Y fixed" with the
// days left, each numbered deficiency with its corrective action and the FSSAI
// question it is about, a deficiency found later, the re-inspection pack PDF,
// and what followed (re-inspection, suspension, hearing; close / reopen).
// URL param: id (notice id).
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  Loading,
  ErrorBox,
  Empty,
  PageHead,
  Field,
  Success,
  Alert,
  DownloadButton,
  errorText,
  errorStatus,
  formError,
  fieldErrors,
} from "../common";
import { InputField, NoticeProgressLine, ViewFileButton } from "./fssaiShared";
import { DOCUMENT_FILE_TYPES, DOCUMENT_MAX_BYTES, day } from "./fssaiUtils";
import "./fssai.css";

const FIXED = new Set(["completed", "verified", "closed"]);
const ACTION_STATUS = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In progress",
  completed: "Completed",
  verified: "Verified",
  closed: "Closed",
};

const OUTCOME_KEYS = ["reinspection_on", "reinspection_outcome", "suspended_on", "suspension_reason", "hearing_on", "hearing_outcome"];
const dateOf = (v) => (v ? String(v).slice(0, 10) : "");

function OutcomeForm({ notice, onSaved }) {
  const [form, setForm] = useState({
    reinspection_on: dateOf(notice.reinspection_on),
    reinspection_outcome: notice.reinspection_outcome || "",
    suspended_on: dateOf(notice.suspended_on),
    suspension_reason: notice.suspension_reason || "",
    hearing_on: dateOf(notice.hearing_on),
    hearing_outcome: notice.hearing_outcome || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const server = fieldErrors(error);
  const formLine = formError(error, OUTCOME_KEYS);

  const input = (status) => ({
    reinspection_on: form.reinspection_on || null,
    reinspection_outcome: form.reinspection_outcome.trim() || null,
    suspended_on: form.suspended_on || null,
    suspension_reason: form.suspension_reason.trim() || null,
    hearing_on: form.hearing_on || null,
    hearing_outcome: form.hearing_outcome.trim() || null,
    ...(status ? { status } : {}),
  });

  const send = async (status) => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const next = await hygieneApi.put(`fssai/notices/${encodeURIComponent(notice.id)}/outcome`, input(status));
      if (!status) setSaved(true);
      onSaved(next);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      noValidate
      aria-label="Re-inspection and hearing"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="hy-set-fs-grid2">
        <InputField id="re-date" type="date" label="Re-inspection date" value={form.reinspection_on} error={server.reinspection_on} onChange={set("reinspection_on")} />
        <InputField id="re-outcome" label="Re-inspection outcome" value={form.reinspection_outcome} maxLength={1000} error={server.reinspection_outcome} onChange={set("reinspection_outcome")} />
        <InputField id="susp-date" type="date" label="Suspended on" value={form.suspended_on} error={server.suspended_on} onChange={set("suspended_on")} />
        <InputField id="susp-reason" label="Reason for suspension" value={form.suspension_reason} maxLength={1000} error={server.suspension_reason} onChange={set("suspension_reason")} />
        <InputField id="hear-date" type="date" label="Hearing date" value={form.hearing_on} error={server.hearing_on} onChange={set("hearing_on")} />
        <InputField id="hear-outcome" label="Hearing outcome" value={form.hearing_outcome} maxLength={1000} error={server.hearing_outcome} onChange={set("hearing_outcome")} />
      </div>
      {formLine ? <Alert>{formLine}</Alert> : null}
      {saved && !busy ? <Success>Saved.</Success> : null}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        {notice.status === "open" ? (
          <button type="button" className="hy-btn" disabled={busy} onClick={() => send("closed")}>Close the notice</button>
        ) : (
          <button type="button" className="hy-btn" disabled={busy} onClick={() => send("open")}>Reopen the notice</button>
        )}
      </div>
    </form>
  );
}

/** The FSSAI inspection question a deficiency is about (counts as Non-compliance in the self-audit while open). */
function QuestionPicker({ links, actionId, itemNumber, canEdit, onLinked }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!links) return null;
  const current = (links.links || []).find((l) => l.action_id === actionId)?.question_number ?? null;
  const label = (q) => `Q${q.number}${q.priority ? " (Priority)" : ""}: ${q.text}`;
  if (!canEdit) {
    const q = (links.questions || []).find((x) => x.number === current);
    return q ? <div className="hy-set-item-meta">FSSAI question: {label(q)}</div> : null;
  }
  return (
    <div style={{ marginTop: 8 }}>
      <Field
        label="FSSAI question"
        hint="While this deficiency is open, the question counts as Non-compliance in the next self-audit."
        error={error ? errorText(error) : null}
        htmlFor={`notice-question-${itemNumber}`}
      >
        <select
          id={`notice-question-${itemNumber}`}
          className="hy-select"
          value={current === null ? "" : String(current)}
          disabled={busy}
          onChange={async (e) => {
            setBusy(true);
            setError(null);
            try {
              await hygieneApi.put(`score/notice-items/${encodeURIComponent(actionId)}`, {
                question_number: e.target.value === "" ? null : Number(e.target.value),
              });
              onLinked();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          <option value="">Not linked</option>
          {(links.questions || []).map((q) => (
            <option key={q.number} value={q.number}>{label(q)}</option>
          ))}
        </select>
      </Field>
    </div>
  );
}

export default function InspectionDetail({ params, go, back }) {
  const id = params.get("id") || "";
  const q = useLoad(() => (id ? hygieneApi.get(`fssai/notices/${encodeURIComponent(id)}`) : Promise.resolve(null)), [id]);
  // The question links are optional: if they fail to load the pickers are simply not shown.
  const links = useLoad(
    () => (id ? hygieneApi.get(`score/notices/${encodeURIComponent(id)}/links`).catch(() => null) : Promise.resolve(null)),
    [id]
  );
  const [text, setText] = useState("");
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState(null);
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachError, setAttachError] = useState(null);
  const [packError, setPackError] = useState(null);

  const backLink = { onBack: back, backLabel: "All inspections and notices" };

  if (!id) {
    return (
      <>
        <PageHead title="Inspections & notices" {...backLink} />
        <Empty title="Notice not found">This notice does not exist, or it belongs to a venue you cannot see.</Empty>
      </>
    );
  }
  if (q.loading && q.data === undefined) {
    return (
      <>
        <PageHead title="Inspections & notices" {...backLink} />
        <Loading />
      </>
    );
  }
  if (q.error && q.data === undefined) {
    const st = errorStatus(q.error);
    return (
      <>
        <PageHead title="Inspections & notices" {...backLink} />
        {st === 404 || st === 403 ? (
          <Empty title="Notice not found">This notice does not exist, or it belongs to a venue you cannot see.</Empty>
        ) : (
          <ErrorBox error={q.error} onRetry={q.reload} />
        )}
      </>
    );
  }

  const n = q.data;
  const isOpen = n.status === "open";

  const attach = async (file) => {
    if (!file) return;
    setAttachError(null);
    if (file.size > DOCUMENT_MAX_BYTES) {
      setAttachError({ message: "The file is larger than 10 MB." });
      return;
    }
    setAttachBusy(true);
    try {
      const next = await hygieneApi.upload(
        `fssai/notices/${encodeURIComponent(n.id)}/file?name=${encodeURIComponent((file.name || "notice").slice(0, 200))}`,
        file
      );
      q.setData(next);
    } catch (err) {
      setAttachError(err);
    } finally {
      setAttachBusy(false);
    }
  };

  const addItem = async (e) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setAddBusy(true);
    setAddError(null);
    try {
      const next = await hygieneApi.post(`fssai/notices/${encodeURIComponent(n.id)}/items`, { text: text.trim() });
      q.setData(next);
      setText("");
      links.reload(true);
    } catch (err) {
      setAddError(err);
    } finally {
      setAddBusy(false);
    }
  };

  return (
    <>
      <PageHead title={`Notice ${n.notice_number}`} {...backLink} />

      <section className="hy-card" aria-label="As printed">
        <h3 className="hy-set-h3">As printed</h3>
        <dl className="hy-set-kv">
          <dt>Notice date</dt>
          <dd>{day(n.issued_on)}</dd>
          <dt>Deadline</dt>
          <dd>{day(n.deadline_on)}</dd>
          {n.officer_name ? (
            <>
              <dt>Officer</dt>
              <dd>{n.officer_name}</dd>
            </>
          ) : null}
        </dl>
        {n.summary ? <p style={{ margin: "10px 0 0", fontSize: 14 }}>{n.summary}</p> : null}
        <div style={{ marginTop: 10 }}><NoticeProgressLine notice={n} /></div>
        <div className="hy-set-fs-links" style={{ marginTop: 10 }}>
          {n.has_file ? (
            <ViewFileButton path={`fssai/notices/${encodeURIComponent(n.id)}/file`} name={n.file_name || "notice"} label="View the notice" />
          ) : (
            <label className="hy-btn hy-btn-sm" style={{ cursor: attachBusy ? "default" : "pointer" }}>
              {attachBusy ? "Uploading…" : "Attach the notice (PDF or photo)"}
              <input
                type="file"
                accept={DOCUMENT_FILE_TYPES}
                disabled={attachBusy}
                style={{ display: "none" }}
                onChange={(e) => {
                  attach(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          <DownloadButton
            className="hy-btn hy-btn-sm"
            path={`fssai/notices/${encodeURIComponent(n.id)}/pack.pdf`}
            name={`notice-${n.notice_number}-pack.pdf`}
            onError={setPackError}
          >
            Download the re-inspection pack (PDF)
          </DownloadButton>
        </div>
        {attachError ? <Alert>{attachError.response ? errorText(attachError) : attachError.message}</Alert> : null}
        {packError ? <Alert>{errorText(packError, "Could not download the pack.")}</Alert> : null}
      </section>

      <section className="hy-card" aria-label="Deficiencies">
        <h3 className="hy-set-h3">Deficiencies</h3>
        {(n.items || []).length === 0 ? (
          <p className="hy-muted" style={{ margin: 0 }}>No deficiencies on this notice.</p>
        ) : (
          <ol className="hy-list">
            {n.items.map((item) => (
              <li key={item.action_id} className="hy-set-item" style={{ display: "block" }}>
                <div className="hy-set-inline">
                  <span className="hy-set-item-title">
                    {item.number}. {String(item.title || "").replace(/^Notice [^#]*#\d+: /, "")}
                  </span>
                  <span className={`hy-badge ${FIXED.has(item.status) ? "hy-badge-green" : "hy-badge-amber"}`}>
                    {ACTION_STATUS[item.status] || item.status}
                  </span>
                </div>
                <div className="hy-set-item-meta">
                  {item.completed_at
                    ? `Fixed by ${item.completed_by || "—"} · ${item.photo_count} ${item.photo_count === 1 ? "photo" : "photos"}`
                    : item.owner_name
                      ? `With ${item.owner_name}`
                      : "Not assigned yet"}
                </div>
                <button type="button" className="hy-link" style={{ marginTop: 4, minHeight: 32 }} onClick={() => go("actions", { id: item.action_id })}>
                  Open the corrective action
                </button>
                <QuestionPicker
                  links={links.data}
                  actionId={item.action_id}
                  itemNumber={item.number}
                  canEdit={isOpen}
                  onLinked={() => links.reload(true)}
                />
              </li>
            ))}
          </ol>
        )}
        {isOpen ? (
          <form onSubmit={addItem} noValidate style={{ marginTop: 12 }}>
            <InputField
              id="add-deficiency"
              label="A deficiency found later"
              value={text}
              maxLength={180}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="hy-btn hy-btn-primary" disabled={addBusy || text.trim().length < 3}>
              {addBusy ? "Adding…" : "Add"}
            </button>
          </form>
        ) : null}
        {addError ? <Alert>{errorText(addError)}</Alert> : null}
      </section>

      <section className="hy-card" aria-label="Re-inspection and hearing">
        <h3 className="hy-set-h3">Re-inspection and hearing</h3>
        <OutcomeForm key={n.status} notice={n} onSaved={(next) => q.setData(next)} />
      </section>
    </>
  );
}
