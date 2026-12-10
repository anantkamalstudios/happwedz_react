// Problems (HygieneTrack "exceptions"): failed or out-of-range items and late, missed or undelivered checklists,
// newest first, with filters (status — "Not resolved" by default — severity, type, venue, area, date found). ?id= opens
// one problem: the item with its reading, safe range and critical limits, photos, the checklist, who acknowledged or
// resolved it, its corrective action (or Create one), reminders and escalations, and the audit trail; Acknowledge
// (optional note) and Resolve (a note is required; final). Refreshed every 15 seconds.
// HygieneTrack: GET /exceptions, GET /exceptions/:id, POST /exceptions/:id/acknowledge|resolve { note? },
// GET /actions/:id (the linked corrective action).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  EXCEPTION_AUDIT,
  EXCEPTION_SEVERITY,
  EXCEPTION_STATUS_FILTERS,
  EXCEPTION_TYPES,
  actorText,
  exceptionTitle,
} from "./labels";
import CreateActionDrawer from "./CreateActionDrawer";
import {
  Badge,
  SeverityBadge,
  ExceptionStatusBadge,
  ExceptionTypeBadge,
  ActionStatusBadge,
  OverdueBadge,
  Loading,
  ErrorBox,
  Empty,
  Alert,
  Info,
  BackButton,
  Pager,
  Drawer,
  Field,
  Facts,
  PhotoStrip,
  PhotoViewer,
  EscalationLog,
} from "./common";
import {
  PAGE_SIZE,
  enc,
  isNotFound,
  useLoad,
  useAction,
  dateTime,
  timeOnly,
  fmtNumber,
  rangeText,
} from "./util";

const EMPTY = { status: "unresolved", severity: "", type: "", property_id: "", department_id: "", date: "", page: 1 };
const EXPECTED = { yes: "Yes", no: "No", done: "Done", not_done: "Not done" };

function ExceptionCard({ x, onOpen }) {
  return (
    <li>
      <button type="button" className="hy-cl-card" onClick={onOpen}>
        <div style={{ minWidth: 0 }}>
          <p className="hy-cl-card-title">{exceptionTitle(x)}</p>
          <p className="hy-cl-card-line">
            {[x.run?.sop_name, x.property?.name, x.department?.name, x.run?.employee_name || "Not assigned"]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {x.item?.answer_display && <p className="hy-cl-card-line">Answer: {x.item.answer_display}</p>}
          <p className="hy-cl-card-muted">Found {dateTime(x.detected_at)}</p>
        </div>
        <div className="hy-cl-card-badges">
          <SeverityBadge severity={x.severity} />
          <ExceptionTypeBadge type={x.type} />
          <ExceptionStatusBadge status={x.status} />
        </div>
      </button>
    </li>
  );
}

function ExceptionsList({ go }) {
  const [filters, setFilters] = useState(EMPTY);
  const query = { status: filters.status, page: filters.page, page_size: PAGE_SIZE };
  for (const k of ["property_id", "department_id", "type", "severity", "date"]) if (filters[k]) query[k] = filters[k];
  const list = useLoad(() => hygieneApi.get("exceptions", query), JSON.stringify(query));
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const properties = list.data?.filters?.properties || [];
  const departments = (list.data?.filters?.departments || []).filter(
    (d) => !filters.property_id || d.property_id === filters.property_id
  );

  let body;
  if (list.loading && !list.data) body = <Loading />;
  else if (list.error) body = <ErrorBox error={list.error} onRetry={list.reload} />;
  else {
    const data = list.data;
    const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
    const to = Math.min(data.total, data.page * data.page_size);
    body =
      data.total === 0 ? (
        data.unresolved === 0 && filters.status === "unresolved" ? (
          <Empty
            title="No open problems — all clear"
            body="Failed or out-of-range items, and late, missed or undelivered checklists, appear here."
          />
        ) : (
          <Empty title="No problems match these filters" body="Change the filters to see more." />
        )
      ) : (
        <section style={{ opacity: list.loading ? 0.6 : 1 }}>
          <p className="hy-cl-count" aria-live="polite">
            {from}–{to} of {data.total}
          </p>
          <ul className="hy-cl-cards">
            {data.exceptions.map((x) => (
              <ExceptionCard key={x.id} x={x} onOpen={() => go("exceptions", { id: x.id })} />
            ))}
          </ul>
          <Pager page={data.page} total={data.total} onPage={(page) => set({ page })} />
        </section>
      );
  }

  return (
    <>
      <div className="hy-cl-head">
        <h2 className="hy-cl-title">Problems</h2>
        <div className="hy-cl-head-actions">
          <button type="button" className="hy-btn" onClick={() => go("actions")}>
            Corrective actions
          </button>
        </div>
      </div>
      <div className="hy-card" role="search" aria-label="Filter problems">
        <div className="hy-cl-filters is-wide">
          <Field id="cl-ex-status" label="Status">
            <select
              id="cl-ex-status"
              className="hy-select"
              value={filters.status}
              onChange={(e) => set({ status: e.target.value })}
            >
              {EXCEPTION_STATUS_FILTERS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-ex-severity" label="Severity">
            <select
              id="cl-ex-severity"
              className="hy-select"
              value={filters.severity}
              onChange={(e) => set({ severity: e.target.value })}
            >
              <option value="">All severities</option>
              {Object.entries(EXCEPTION_SEVERITY).map(([v, [l]]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-ex-type" label="Type">
            <select id="cl-ex-type" className="hy-select" value={filters.type} onChange={(e) => set({ type: e.target.value })}>
              <option value="">All types</option>
              {Object.entries(EXCEPTION_TYPES)
                .filter(([v]) => v !== "incident")
                .map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
            </select>
          </Field>
          <Field id="cl-ex-property" label="Venue">
            <select
              id="cl-ex-property"
              className="hy-select"
              value={filters.property_id}
              onChange={(e) => set({ property_id: e.target.value, department_id: "" })}
            >
              <option value="">All venues</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-ex-department" label="Area">
            <select
              id="cl-ex-department"
              className="hy-select"
              value={filters.department_id}
              onChange={(e) => set({ department_id: e.target.value })}
            >
              <option value="">All areas</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-ex-date" label="Date found" hint="Each venue's own date.">
            <input
              id="cl-ex-date"
              type="date"
              className="hy-input"
              value={filters.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
        </div>
      </div>
      {body}
    </>
  );
}

function NoteDrawer({ id, kind, onClose, onDone }) {
  const save = useAction();
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const resolve = kind === "resolve";
  const submit = async (e) => {
    e.preventDefault();
    const text = note.trim();
    if (resolve && text.length < 3) return setProblem("Enter what was done (at least 3 characters).");
    setProblem("");
    try {
      const detail = await save.run(() => hygieneApi.post(`exceptions/${enc(id)}/${kind}`, text ? { note: text } : {}));
      onDone(detail);
      onClose();
    } catch {
      /* shown below */
    }
    return undefined;
  };
  return (
    <Drawer title={resolve ? "Resolve this problem" : "Acknowledge this problem"} closeLabel="Keep open" onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">
          {resolve ? "Say what was done. Resolving is final." : "Tell your team you are dealing with it. A note is optional."}
        </p>
        <Alert error={save.error} />
        <Field id={`cl-ex-${kind}-note`} label={resolve ? "What was done" : "Note (optional)"} error={problem}>
          <textarea
            id={`cl-ex-${kind}-note`}
            className="hy-textarea"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <div className="hy-cl-actions">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
            {save.busy ? "Saving…" : resolve ? "Resolve" : "Acknowledge"}
          </button>
          <button type="button" className="hy-btn" onClick={onClose}>
            Keep open
          </button>
        </div>
      </form>
    </Drawer>
  );
}

/** The problem's corrective action, or a way to create one. */
function ExceptionAction({ detail, title, go }) {
  const { exception: x, run } = detail;
  const linked = x.corrective_action_id;
  const action = useLoad(() => hygieneApi.get(`actions/${enc(linked)}`), linked || "", { enabled: Boolean(linked) });
  const [creating, setCreating] = useState(false);
  // The owner may manage actions (action.manage); HygieneTrack checks again.
  const canCreate = !linked && x.status !== "resolved" && run.property !== null && detail.can_manage;
  if (!linked && !canCreate) return null;
  const a = action.data?.action;
  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">Corrective action</h3>
      {linked ? (
        a ? (
          <div>
            <button type="button" className="hy-cl-link-btn" onClick={() => go("actions", { id: a.id })}>
              {a.title}
            </button>
            <p className="hy-small hy-cl-wrap" style={{ margin: "4px 0" }}>
              {[a.owner?.name || "No owner yet", `Due ${dateTime(a.due_at, a.time_zone)}`].join(" · ")}
            </p>
            <div className="hy-cl-inline">
              <ActionStatusBadge status={a.status} />
              {a.overdue && <OverdueBadge />}
            </div>
            {a.status === "completed" && (
              <div className="hy-note hy-cl-banner" style={{ marginTop: 10 }}>
                <p style={{ fontWeight: 600 }}>
                  Done by {a.completed_by || "No owner yet"} — waiting for a manager to check and verify it.
                </p>
                {action.data?.can_verify && (
                  <button type="button" className="hy-btn hy-btn-primary" onClick={() => go("actions", { id: a.id })}>
                    Check and verify
                  </button>
                )}
              </div>
            )}
            {(a.status === "verified" || a.status === "closed") && a.verified_by && (
              <p className="hy-small" style={{ color: "var(--hy-green)", fontWeight: 600, marginTop: 6 }}>
                Verified by {a.verified_by}.
              </p>
            )}
          </div>
        ) : (
          <button type="button" className="hy-cl-link-btn" onClick={() => go("actions", { id: linked })}>
            Open the corrective action
          </button>
        )
      ) : (
        <>
          <p className="hy-muted hy-small">
            Assign someone to fix this, with a due time. Critical problems get one automatically.
          </p>
          <button type="button" className="hy-btn" onClick={() => setCreating(true)}>
            Create corrective action
          </button>
        </>
      )}
      {creating && run.property && (
        <CreateActionDrawer
          source={{
            kind: "exception",
            exceptionId: x.id,
            propertyId: run.property.id,
            zone: run.property.time_zone,
            title,
          }}
          onClose={() => setCreating(false)}
          onCreated={(actionId) => go("actions", { id: actionId })}
        />
      )}
    </section>
  );
}

function criticalText(item) {
  const unit = item.unit ? ` ${item.unit}` : "";
  return (
    [
      item.critical_max !== null && item.critical_max !== undefined ? `Critical above ${fmtNumber(item.critical_max)}${unit}` : null,
      item.critical_min !== null && item.critical_min !== undefined ? `Critical below ${fmtNumber(item.critical_min)}${unit}` : null,
    ]
      .filter(Boolean)
      .join(" · ") || null
  );
}

function ExceptionDetailView({ detail, setDetail, go }) {
  const { exception: x, run, item } = detail;
  const zone = run.property?.time_zone;
  const time = (iso) => (iso ? dateTime(iso, zone) : null);
  const [drawer, setDrawer] = useState(null);
  const [photo, setPhoto] = useState(null);
  const title = exceptionTitle({ ...x, item: x.item || item, run: { ...run, ...(x.run || {}) } });
  const safe = item ? rangeText(item) : null;
  const critical = item ? criticalText(item) : null;
  const photos = item?.photos || [];
  return (
    <>
      <div className="hy-cl-head">
        <h2 className="hy-cl-title">{title}</h2>
      </div>
      <div className="hy-cl-badges">
        <SeverityBadge severity={x.severity} />
        <ExceptionTypeBadge type={x.type} />
        <ExceptionStatusBadge status={x.status} />
      </div>
      {x.status === "resolved" && <Info>Resolved: this problem is closed.</Info>}

      {detail.audit_flag && (
        <section className="hy-card" style={{ borderColor: "var(--hy-red)" }}>
          <h3 className="hy-cl-h3">Flagged by THE DCO</h3>
          <p className="hy-small">
            THE DCO reviewed this checklist and found it not compliant. Acknowledge it, then resolve it with what was
            done.
          </p>
          <p className="hy-small hy-cl-wrap">
            <strong>Reason:</strong> {detail.audit_flag.reason}
          </p>
          {detail.audit_flag.whole_run && <p className="hy-small">The whole checklist is flagged.</p>}
          <p className="hy-muted hy-small">Flagged {time(detail.audit_flag.flagged_at)}</p>
        </section>
      )}

      <section className="hy-card" aria-label="About this problem">
        <p style={{ marginBottom: 12 }}>
          <button type="button" className="hy-cl-link-btn" onClick={() => go("checklists", { id: run.id })}>
            Open the checklist: {run.sop_name}
          </button>
        </p>
        <Facts
          items={[
            ["Venue", run.property?.name],
            ["Area", run.department?.name],
            ["Assigned to", run.employee?.full_name || "Not assigned"],
            ["Found", time(x.detected_at)],
            ["Deadline", time(run.deadline_at)],
            ["Submitted", time(run.submitted_at)],
            ["Acknowledged", x.acknowledged_at ? `${x.acknowledged_by || "Someone"}, ${time(x.acknowledged_at)}` : null],
            ["Acknowledgement note", x.acknowledged_note],
            ["Resolved", x.resolved_at ? `${x.resolved_by || "Someone"}, ${time(x.resolved_at)}` : null],
            ["What was done", x.resolved_note],
          ]}
        />
        {detail.can_manage && x.status !== "resolved" && (
          <div className="hy-cl-actions">
            {x.status === "open" && (
              <button type="button" className="hy-btn" onClick={() => setDrawer("acknowledge")}>
                Acknowledge
              </button>
            )}
            <button type="button" className="hy-btn hy-btn-primary" onClick={() => setDrawer("resolve")}>
              Resolve
            </button>
          </div>
        )}
      </section>

      {item && (
        <section className="hy-card">
          <h3 className="hy-cl-h3">Item {item.position}</h3>
          <p className="hy-cl-item-title">{item.text?.en}</p>
          <div className="hy-cl-inline" style={{ margin: "6px 0" }}>
            {item.critical && <Badge>Critical item</Badge>}
            {item.answer?.critical && <Badge tone="red">Critical</Badge>}
            {item.answer?.out_of_range && <Badge tone="amber">Out of range</Badge>}
          </div>
          <p className="hy-small hy-cl-wrap">
            <strong>Answer:</strong>{" "}
            {item.answer?.display ?? <span className="hy-muted">Not answered yet</span>}
            {item.answer && <span className="hy-muted"> · {timeOnly(item.answer.answered_at, zone)}</span>}
          </p>
          {safe && <p className="hy-small">Safe range: {safe}</p>}
          {critical && <p className="hy-small">{critical}</p>}
          {item.expected_answer && (item.type === "yes_no" || item.type === "done_not_done") && (
            <p className="hy-small">Expected answer: {EXPECTED[item.expected_answer] || item.expected_answer}</p>
          )}
          {item.answer?.reason && (
            <p className="hy-small hy-cl-wrap">
              <strong>Reason:</strong> {item.answer.reason}
            </p>
          )}
          {item.answer?.comment && (
            <p className="hy-small hy-cl-wrap">
              <strong>Comment:</strong> {item.answer.comment}
            </p>
          )}
          <PhotoStrip photos={photos} label={`Photos of ${item.text?.en}`} onOpen={setPhoto} />
        </section>
      )}

      <ExceptionAction detail={detail} title={item?.text?.en || run.sop_name} go={go} />

      <section className="hy-card">
        <EscalationLog entries={detail.escalations} zone={zone} />
      </section>

      <section className="hy-cl-section">
        <h3 className="hy-cl-h3">Audit trail</h3>
        <ol className="hy-cl-rows">
          {(detail.audit || []).map((a) => {
            const key = a.action.replace(/^exception\./, "");
            const note = a.after && typeof a.after.note === "string" ? a.after.note : null;
            return (
              <li key={a.id} className="hy-cl-row-item">
                <div className="hy-cl-split">
                  <span className="hy-small">
                    {EXCEPTION_AUDIT[key] || a.action} ·{" "}
                    <span className="hy-muted">{actorText(a.actor_type, a.actor_name)}</span>
                  </span>
                  <span className="hy-muted hy-small">{time(a.created_at)}</span>
                </div>
                {note && <p className="hy-small hy-cl-wrap">Note: {note}</p>}
              </li>
            );
          })}
        </ol>
      </section>

      {drawer && <NoteDrawer id={x.id} kind={drawer} onClose={() => setDrawer(null)} onDone={setDetail} />}
      {photo !== null && item && (
        <PhotoViewer
          title={`Photos of ${item.text?.en}`}
          photos={photos}
          index={photo}
          onIndex={setPhoto}
          onClose={() => setPhoto(null)}
        />
      )}
    </>
  );
}

function ExceptionDetail({ id, go }) {
  const q = useLoad(() => hygieneApi.get(`exceptions/${enc(id)}`), id, { poll: 15000 });
  const back = <BackButton onClick={() => go("exceptions")}>Back to problems</BackButton>;
  if (q.loading && !q.data) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (q.error && !q.data) {
    return (
      <>
        {back}
        {isNotFound(q.error) ? (
          <div className="hy-card hy-center">
            <p className="hy-cl-state-title">Problem not found</p>
            <p className="hy-muted">It does not exist, or you cannot see it.</p>
          </div>
        ) : (
          <ErrorBox error={q.error} onRetry={q.reload} />
        )}
      </>
    );
  }
  return (
    <>
      {back}
      <ExceptionDetailView detail={q.data} setDetail={q.setData} go={go} />
    </>
  );
}

export default function ExceptionsPage({ go, params }) {
  const id = params.get("id");
  if (id) return <ExceptionDetail key={id} id={id} go={go} />;
  return <ExceptionsList go={go} />;
}
