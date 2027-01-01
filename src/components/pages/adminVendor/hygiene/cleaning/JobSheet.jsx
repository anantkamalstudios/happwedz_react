// One job: every area with its clean, before and after photos, and the owner's decisions. A person decides whether an
// area is clean, and a fine only counts after Approve.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import HygieneImage from "../shared/HygieneImage";
import { Alert, Field, Loaded, Sheet, confirmAction, errorText, fmtDateTime, fmtDay, useAction, useLoad } from "../settings/common";
import { areaState, photoRows, rupees, toggled } from "./cleaningUtil";

const EXTRA_TIME = [15, 30, 60, 120];
const FINE_TEXT = { pending: "waiting for your approval", approved: "approved, not paid", cancelled: "cancelled", paid: "paid" };

function Photo({ kind, id, title, sub, onOpen }) {
  const path = `cleaning/pictures/${kind}/${id}`;
  return (
    <figure className="hy-clean-photo">
      <figcaption>{title}</figcaption>
      {id ? (
        <button type="button" onClick={() => onOpen({ path, title })} aria-label={`Open photo: ${title}`}>
          <HygieneImage key={path} src={`${path}?size=thumb`} alt={title} />
        </button>
      ) : (
        <span className="hy-clean-nophoto">No photo</span>
      )}
      {sub ? <small>{sub}</small> : null}
    </figure>
  );
}

const sentText = (p, zone) => (p ? `${fmtDateTime(p.uploaded_at, zone)}${p.source === "gallery" ? " · From gallery" : ""}` : "");

function NotClean({ rows, busy, onSend, onClose }) {
  const [problem, setProblem] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [views, setViews] = useState([]);
  return (
    <div className="hy-set-panel">
      <Field label="What is not clean?" hint="This goes to them on WhatsApp.">
        <input className="hy-input" maxLength={200} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Example: the floor near the sink" />
      </Field>
      {rows.length > 1 ? (
        <Field label="Which view needs a new photo?" hint="Choose none to ask for all of them.">
          <div className="hy-set-inline">
            {rows.map((r) => (
              <label key={r.spotId} className="hy-set-chip">
                <input type="checkbox" checked={views.includes(r.spotId)} onChange={(e) => setViews(toggled(views, r.spotId, e.target.checked))} />
                {r.label}
              </label>
            ))}
          </div>
        </Field>
      ) : null}
      <Field label="Time to clean again">
        <select className="hy-select" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
          {EXTRA_TIME.map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </Field>
      <div className="hy-set-inline">
        <button type="button" className="hy-btn hy-btn-primary" disabled={busy || !problem.trim()} onClick={() => onSend({ problem: problem.trim(), minutes, spot_ids: views })}>
          Send to clean again
        </button>
        <button type="button" className="hy-btn" onClick={onClose}>Back</button>
      </div>
    </div>
  );
}

function Fine({ task, canAdd, busy, act }) {
  const fine = task.fine;
  const [amount, setAmount] = useState(String(fine?.amount_rupees || task.suggested_fine_rupees || ""));
  const [adding, setAdding] = useState(false);
  const value = Math.round(Number(amount));
  const input = (
    <Field label="Fine amount (₹)">
      <input className="hy-input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
    </Field>
  );
  const change = (body) => act(() => hygieneApi.put(`cleaning/fines/${fine.id}`, body));
  if (!fine) {
    if (!canAdd) return null;
    if (!adding) return <button type="button" className="hy-link hy-small" onClick={() => setAdding(true)}>Add a fine</button>;
    return (
      <div className="hy-set-panel">
        {input}
        <div className="hy-set-inline">
          <button type="button" className="hy-btn hy-btn-primary" disabled={busy || !value} onClick={() => act(() => hygieneApi.post(`cleaning/tasks/${task.id}/fine`, { amount_rupees: value, note: null }))}>
            Add, then approve
          </button>
          <button type="button" className="hy-btn" onClick={() => setAdding(false)}>Back</button>
        </div>
      </div>
    );
  }
  return (
    <div className="hy-set-panel">
      <p style={{ margin: "0 0 8px" }}><b>Fine {rupees(fine.amount_rupees)}</b>: {FINE_TEXT[fine.status]}</p>
      {fine.status === "pending" ? input : null}
      <div className="hy-set-inline">
        {fine.status === "pending" ? (
          <button type="button" className="hy-btn hy-btn-primary" disabled={busy || !value} onClick={() => confirmAction(`Approve a fine of ${rupees(value)}?`) && change({ status: "approved", amount_rupees: value })}>
            Approve fine
          </button>
        ) : null}
        {fine.status === "approved" ? (
          <button type="button" className="hy-btn hy-btn-primary" disabled={busy} onClick={() => change({ status: "paid" })}>Mark as paid</button>
        ) : null}
        {fine.status === "pending" || fine.status === "approved" ? (
          <button type="button" className="hy-btn" disabled={busy} onClick={() => confirmAction("Cancel this fine?") && change({ status: "cancelled" })}>Cancel fine</button>
        ) : null}
      </div>
    </div>
  );
}

function Area({ job, task, zone, busy, act, onPhoto }) {
  const [form, setForm] = useState(null);
  const state = areaState(task);
  const rows = photoRows(task);
  const sent = rows.some((r) => r.after);
  // Before the work starts there is nothing to decide yet.
  const begun = Date.now() >= new Date(job.starts_at).getTime();
  const open = begun && !task.closed && job.status === "open";
  const decide = (body) => act(() => hygieneApi.post(`cleaning/tasks/${task.id}/decision`, body)).then((ok) => ok && setForm(null));
  return (
    <section className="hy-clean-area">
      <div className="hy-clean-area-head">
        <h4 className="hy-set-item-title">{task.area}</h4>
        <span className={`hy-clean-chip is-${state.tone}`}>{state.text}</span>
      </div>
      <p className="hy-set-item-meta">
        {task.closed ? `Closed ${fmtDateTime(task.closed_at, zone)}` : `Clean by ${fmtDateTime(task.due_at, zone)}`}
        {task.reminders_sent ? ` · ${task.reminders_sent} ${task.reminders_sent === 1 ? "reminder" : "reminders"} sent` : ""}
        {task.problem ? ` · Problem: ${task.problem}` : ""}
      </p>
      {rows.map((r) => (
        <div key={r.spotId} className="hy-clean-photos">
          <Photo kind="spot" id={r.spotId} title={r.label ? `When clean: ${r.label}` : "When clean"} onOpen={onPhoto} />
          {job.kind === "event" ? <Photo kind="photo" id={r.before?.id} title="Before work" sub={sentText(r.before, zone)} onOpen={onPhoto} /> : null}
          <Photo kind="photo" id={r.after?.id} title={job.kind === "event" ? "After event" : "Today's photo"} sub={r.after ? `${job.person || ""} · ${sentText(r.after, zone)}` : ""} onOpen={onPhoto} />
        </div>
      ))}
      {open && !form ? (
        <div className="hy-set-inline">
          <button type="button" className="hy-btn hy-btn-sm hy-btn-primary" disabled={busy} onClick={() => (sent || confirmAction("No photo was sent for this area. Mark it clean anyway?")) && decide({ decision: "clean" })}>Clean</button>
          {sent ? <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => setForm("not_clean")}>Not clean</button> : null}
          <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => setForm("extend")}>Give more time</button>
          <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => confirmAction("Close this area as not clean? They get no more reminders.") && decide({ decision: "close" })}>Close</button>
        </div>
      ) : null}
      {open && form === "not_clean" ? (
        <NotClean rows={rows} busy={busy} onClose={() => setForm(null)} onSend={(b) => decide({ decision: "not_clean", ...b })} />
      ) : null}
      {open && form === "extend" ? (
        <div className="hy-set-inline">
          {EXTRA_TIME.map((m) => (
            <button key={m} type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => decide({ decision: "extend", minutes: m })}>{m} min</button>
          ))}
          <button type="button" className="hy-link hy-small" onClick={() => setForm(null)}>Back</button>
        </div>
      ) : null}
      <Fine key={task.fine?.status || "none"} task={task} busy={busy} act={act} canAdd={begun && job.kind === "event" && job.status !== "cancelled"} />
    </section>
  );
}

export default function JobSheet({ jobId, zone, onClose, onChanged }) {
  const q = useLoad(() => hygieneApi.get(`cleaning/jobs/${jobId}`), [jobId]);
  const [run, busy, error] = useAction();
  const [photo, setPhoto] = useState(null);
  const [copied, setCopied] = useState(false);
  /** Does one change; the sheet shows what went wrong. True when it worked. */
  const act = (fn) =>
    run(async () => {
      q.setData(await fn());
      onChanged();
      return true;
    }).catch(() => false);
  const copy = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt("Copy this link:", link);
    }
  };
  return (
    <>
      <Sheet title={q.data?.assignee || "Cleaning"} onClose={onClose}>
        <Loaded q={q}>
          {(job) => (
            <>
              <p className="hy-muted hy-small">
                {job.kind === "event" ? `Event on ${fmtDay(job.date)}` : `Daily cleaning on ${fmtDay(job.date)}`}
                {job.shift ? ` · ${job.shift}` : ""} · {fmtDateTime(job.starts_at, zone)} to {fmtDateTime(job.ends_at, zone)}
              </p>
              {job.note ? <p>{job.note}</p> : null}
              {job.message_problem ? <div className="hy-note">WhatsApp message not sent: {job.message_problem}</div> : null}
              <Alert>{error ? errorText(error) : null}</Alert>
              {job.tasks.map((t) => (
                <Area key={t.id} job={job} task={t} zone={zone} busy={busy} act={act} onPhoto={setPhoto} />
              ))}
              {job.status === "open" ? (
                <div className="hy-set-inline" style={{ marginTop: 12 }}>
                  <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => act(() => hygieneApi.post(`cleaning/jobs/${job.id}/resend`, {}))}>Send message again</button>
                  <button type="button" className="hy-btn hy-btn-sm" onClick={() => copy(job.link)}>{copied ? "Link copied" : "Copy photo link"}</button>
                  <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => confirmAction("Cancel this work? The photo link stops working.") && act(() => hygieneApi.post(`cleaning/jobs/${job.id}/cancel`, {}))}>Cancel work</button>
                </div>
              ) : null}
            </>
          )}
        </Loaded>
      </Sheet>
      {photo ? (
        <div className="hy-clean-full" role="dialog" aria-modal="true" aria-label={photo.title} onClick={() => setPhoto(null)}>
          <HygieneImage key={photo.path} src={photo.path} alt={photo.title} />
          <button type="button" className="hy-btn" onClick={() => setPhoto(null)}>Close photo</button>
        </div>
      ) : null}
    </>
  );
}
