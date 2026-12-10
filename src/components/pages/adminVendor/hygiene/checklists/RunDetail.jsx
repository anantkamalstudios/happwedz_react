// One checklist run, opened from Checklists or Review: status and flags, Verify / Return (when the owner may decide),
// the decision and resubmission links, "How far along", the details (key facts first, "More details" for the rest),
// Cancel run, the log panel, Share the report / PDF, and tabs Answers | Problems | WhatsApp | History. Refreshed every
// 10 seconds so new answers appear. HygieneTrack: GET /runs/:id, GET /runs/:id/verification, POST /runs/:id/verify,
// POST /runs/:id/return { reason }, POST /runs/:id/cancel { reason }.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { POWERED_BY, RUN_AUDIT, WORKFLOW_LABELS, actorText, notDeliveredText } from "./labels";
import { ChatMessages, RunGroupView, RunLogPanel, ShareReport } from "./RunExtras";
import { ItemRow } from "./RunItems";
import {
  Badge,
  RunStatusBadge,
  RunFlags,
  SeverityBadge,
  ExceptionStatusBadge,
  ExceptionTypeBadge,
  Loading,
  ErrorBox,
  Alert,
  Info,
  BackButton,
  Tabs,
  Drawer,
  Field,
  Facts,
  PhotoViewer,
  EscalationLog,
} from "./common";
import {
  enc,
  isNotFound,
  useLoad,
  useAction,
  dateTime,
  plural,
} from "./util";

const RETURN_REASON_MAX = 500;

function decisionText(d) {
  const name = d.by?.name || "Someone";
  const time = dateTime(d.at);
  return d.outcome === "verified" ? `Verified by ${name} on ${time}.` : `Returned by ${name} on ${time}.`;
}

/** The decision on this run and its resubmission links (nothing when no verification and no links). */
function VerificationPanel({ v, openReview }) {
  if (!v || (!v.requires_verification && !v.resubmission_of && !v.resubmission)) return null;
  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">Verification</h3>
      {v.resubmission_of && (
        <div style={{ marginBottom: 8 }}>
          <p className="hy-small" style={{ margin: 0 }}>
            This is a resubmission of a returned checklist.{" "}
            <button type="button" className="hy-cl-link-btn" onClick={() => openReview(v.resubmission_of.id)}>
              Open the returned checklist
            </button>
          </p>
          {v.resubmission_of.verification?.reason && (
            <p className="hy-muted hy-small hy-cl-wrap" style={{ margin: 0 }}>
              Reason: {v.resubmission_of.verification.reason}
            </p>
          )}
        </div>
      )}
      {v.verification ? (
        <div style={{ marginBottom: 8 }}>
          <p className="hy-small" style={{ margin: 0 }}>
            {decisionText(v.verification)}
          </p>
          {v.verification.reason && (
            <p className="hy-muted hy-small hy-cl-wrap" style={{ margin: 0 }}>
              Reason: {v.verification.reason}
            </p>
          )}
        </div>
      ) : (
        v.requires_verification &&
        v.blocked_reason !== "not_submitted" && <p className="hy-muted hy-small">Waiting for a manager's verification.</p>
      )}
      {v.blocked_reason === "own_run" && (
        <Info>You submitted this checklist, so another manager verifies it.</Info>
      )}
      {v.resubmission && (
        <p className="hy-cl-inline hy-small" style={{ margin: 0 }}>
          <button type="button" className="hy-cl-link-btn" onClick={() => openReview(v.resubmission.id)}>
            Open the resubmission
          </button>
          <RunStatusBadge status={v.resubmission.status} />
        </p>
      )}
    </section>
  );
}

function ReasonDrawer({ title, intro, label, hint, max, confirm, keep, onClose, onSubmit }) {
  const save = useAction();
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3) return setProblem("Enter the reason (at least 3 characters).");
    setProblem("");
    try {
      await save.run(() => onSubmit(reason.trim()));
      onClose();
    } catch {
      /* shown below */
    }
    return undefined;
  };
  return (
    <Drawer title={title} closeLabel={keep} onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">{intro}</p>
        <Alert error={save.error} />
        <Field id="cl-reason" label={label} hint={hint} error={problem}>
          <input
            id="cl-reason"
            className="hy-input"
            maxLength={max}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="hy-cl-actions">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
            {save.busy ? "Saving…" : confirm}
          </button>
          <button type="button" className="hy-btn" onClick={onClose}>
            {keep}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

function Detail({ detail, setDetail, refresh, verification, onDecided, go, openRun, openReview }) {
  const { run } = detail;
  const zone = run.property?.time_zone;
  const time = (iso) => (iso ? dateTime(iso, zone) : null);
  const [photo, setPhoto] = useState(null);
  const [drawer, setDrawer] = useState(null); // "cancel" | "return"
  const [tab, setTab] = useState("answers");
  const verify = useAction();
  const submitted = run.status === "submitted" || run.status === "verified";

  const keyFacts = [
    ["Venue", run.property?.name],
    ["Area", run.department?.name],
    ["Assigned to", run.employee?.full_name || "Not assigned"],
    ["Submitted", time(run.submitted_at)],
    ["Deadline", time(run.deadline_at)],
    [
      "Score",
      run.score === null || run.score === undefined
        ? submitted
          ? "No scored items"
          : null
        : `${Math.round(run.score)}%`,
    ],
  ];
  const moreFacts = [
    ["Checklist version", `Version ${run.version_number}`],
    ["Workflow label", run.workflow_label ? WORKFLOW_LABELS[run.workflow_label] || run.workflow_label : null],
    ["Starts", time(run.scheduled_for)],
    ["Grace period", plural(run.grace_minutes ?? 0, "minute", "minutes")],
    ["Sent", time(run.sent_at)],
    ["Started", time(run.started_at)],
    ["Late since", time(run.late_at)],
    ["Missed", time(run.missed_at)],
    ["Cancelled", time(run.cancelled_at)],
    ["Reason", run.cancel_reason],
    [
      "Now at",
      ["in_progress", "late"].includes(run.status) && run.started_at
        ? `Item ${Math.min(run.current_position, run.item_count)} of ${run.item_count}`
        : null,
    ],
  ].filter(([, v]) => v);

  const openItem = photo ? detail.items.find((i) => i.key === photo.key) : null;
  const doVerify = async () => {
    try {
      const v = await verify.run(() => hygieneApi.post(`runs/${enc(run.id)}/verify`, {}));
      onDecided(v);
    } catch {
      /* shown below */
    }
  };

  return (
    <>
      <div className="hy-cl-head">
        <div style={{ minWidth: 0 }}>
          <h2 className="hy-cl-title">{run.sop_name}</h2>
        </div>
        {verification?.can_decide && (
          <div role="region" aria-label="Verify or return">
            <div className="hy-cl-head-actions">
              <button type="button" className="hy-btn hy-btn-primary" disabled={verify.busy} onClick={doVerify}>
                {verify.busy ? "Verifying…" : "Verify"}
              </button>
              <button type="button" className="hy-btn" onClick={() => setDrawer("return")}>
                Return
              </button>
            </div>
            <Alert error={verify.error} />
          </div>
        )}
      </div>

      <div className="hy-cl-badges">
        <RunStatusBadge status={run.status} />
        <RunFlags run={{ ...run, late: Boolean(run.late_at) }} />
        {run.paused && <Badge>Paused by the staff member</Badge>}
      </div>
      {submitted && <Info>Submitted: the answers, readings, photos, times and version are locked.</Info>}
      {run.status === "not_delivered" && <Alert>{notDeliveredText(run.status_reason)}</Alert>}

      <div className="hy-cl-detail">
        <aside className="hy-cl-aside" aria-label="Details">
          <section className="hy-card">
            <h3 className="hy-cl-h3">Details</h3>
            <Facts items={keyFacts} />
            {moreFacts.length > 0 && (
              <details className="hy-cl-more">
                <summary>More details ({moreFacts.length})</summary>
                <Facts items={moreFacts} />
              </details>
            )}
            {detail.can_cancel && (
              <div className="hy-cl-actions">
                <button type="button" className="hy-btn" onClick={() => setDrawer("cancel")}>
                  Cancel run
                </button>
              </div>
            )}
          </section>
          <RunLogPanel
            log={detail.log}
            zone={zone}
            status={run.status}
            statusReason={run.status_reason}
            openRun={openRun}
          />
          {submitted && <ShareReport runId={run.id} />}
        </aside>

        <div className="hy-cl-main" style={{ minWidth: 0 }}>
          <VerificationPanel v={verification} openReview={openReview} />
          {detail.group && <RunGroupView detail={detail} group={detail.group} openRun={openRun} />}

          <Tabs
            label="Checklist sections"
            items={[
              ["answers", `Answers (${detail.items.length})`],
              ["exceptions", `Problems (${detail.exceptions.length})`],
              ["messages", `WhatsApp (${detail.messages.length})`],
              ["history", "History"],
            ]}
            selected={tab}
            onSelect={setTab}
          />

          {tab === "answers" && (
            <ul className="hy-cl-items">
              {detail.items.map((item) => (
                <ItemRow
                  key={item.key}
                  detail={detail}
                  item={item}
                  onOpenPhoto={(index) => setPhoto({ key: item.key, index })}
                  onDetail={setDetail}
                  onChanged={refresh}
                  go={go}
                  openRun={openRun}
                />
              ))}
            </ul>
          )}

          {tab === "exceptions" && (
            <>
              {detail.exceptions.length === 0 ? (
                <p className="hy-muted hy-small">No problems.</p>
              ) : (
                <ul className="hy-cl-rows" style={{ marginBottom: 16 }}>
                  {detail.exceptions.map((x) => {
                    const item = detail.items.find((i) => i.key === x.item_key);
                    return (
                      <li key={x.id} className="hy-cl-row-item">
                        <button
                          type="button"
                          className="hy-cl-link-btn hy-small"
                          onClick={() => go("exceptions", { id: x.id })}
                        >
                          {item ? `${item.position}. ${item.text?.en}` : run.sop_name}
                        </button>
                        <span className="hy-cl-inline">
                          <SeverityBadge severity={x.severity} />
                          <ExceptionTypeBadge type={x.type} />
                          <ExceptionStatusBadge status={x.status} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <EscalationLog entries={detail.escalations} zone={zone} poweredBy={false} />
            </>
          )}

          {tab === "messages" && (
            <>
              <p className="hy-muted hy-small">{POWERED_BY}</p>
              {detail.messages.length === 0 ? (
                <p className="hy-muted hy-small">No messages yet.</p>
              ) : (
                <ChatMessages messages={detail.messages} zone={zone} employeeName={run.employee?.full_name || ""} />
              )}
            </>
          )}

          {tab === "history" && (
            <ol className="hy-cl-rows">
              {detail.audit.map((a) => {
                const key = a.action.replace(/^run\./, "");
                return (
                  <li key={a.id} className="hy-cl-row-item">
                    <div className="hy-cl-split">
                      <span className="hy-small">
                        {RUN_AUDIT[key] || a.action} · <span className="hy-muted">{actorText(a.actor_type, a.actor_name)}</span>
                      </span>
                      <span className="hy-muted hy-small">{time(a.created_at)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>

      {openItem && (
        <PhotoViewer
          title={`Photos of ${openItem.text?.en}`}
          photos={openItem.photos}
          index={photo.index}
          onIndex={(index) => setPhoto({ key: openItem.key, index })}
          onClose={() => setPhoto(null)}
          meta={(p) => (
            <>
              <p className="hy-small" style={{ marginTop: 8 }}>
                Received {dateTime(p.received_at, zone)} · {Math.max(1, Math.round((p.size_bytes || 0) / 1024))} KB
              </p>
              {p.sha256 && <p className="hy-muted hy-cl-xs hy-cl-break">SHA-256: {p.sha256}</p>}
              {p.compressed === false && <p className="hy-muted hy-cl-xs">Stored as received.</p>}
            </>
          )}
        />
      )}
      {drawer === "cancel" && (
        <ReasonDrawer
          title="Cancel this run"
          intro="The run will not count as missed. If the staff member has started it, they are told on WhatsApp."
          label="Reason"
          max={300}
          confirm="Cancel run"
          keep="Keep it"
          onClose={() => setDrawer(null)}
          onSubmit={async (reason) => setDetail(await hygieneApi.post(`runs/${enc(run.id)}/cancel`, { reason }))}
        />
      )}
      {drawer === "return" && (
        <ReasonDrawer
          title="Return the checklist"
          intro="The checklist stays as it was submitted. The same checklist is sent again to the same person on WhatsApp, and they see your reason when they start it."
          label="Reason"
          hint="What must be done again or done differently (3–500 characters)."
          max={RETURN_REASON_MAX}
          confirm="Return the checklist"
          keep="Keep it"
          onClose={() => setDrawer(null)}
          onSubmit={async (reason) => onDecided(await hygieneApi.post(`runs/${enc(run.id)}/return`, { reason }))}
        />
      )}
    </>
  );
}

/** `from` is the section the run was opened from ("checklists" or "review"): the back button returns there. */
export default function RunDetail({ id, go, from = "checklists" }) {
  const run = useLoad(() => hygieneApi.get(`runs/${enc(id)}`), id, { poll: 10000 });
  const verification = useLoad(() => hygieneApi.get(`runs/${enc(id)}/verification`), id, { poll: 15000 });
  const back = (
    <BackButton onClick={() => go(from)}>{from === "review" ? "Back to review" : "Back to checklists"}</BackButton>
  );
  const openRun = (runId) => go(from === "review" ? "review" : "checklists", { id: runId });
  const openReview = (runId) => go(from, { id: runId });

  const current = run.data?.run?.id === id ? run.data : null;
  if (!current && !run.error) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (run.error && !current) {
    return (
      <>
        {back}
        {isNotFound(run.error) ? (
          <div className="hy-card hy-center">
            <p className="hy-cl-state-title">Checklist not found</p>
            <p className="hy-muted">It does not exist, or you cannot see it.</p>
          </div>
        ) : (
          <ErrorBox error={run.error} onRetry={run.reload} />
        )}
      </>
    );
  }
  return (
    <>
      {back}
      <Detail
        key={id}
        detail={current}
        setDetail={run.setData}
        refresh={run.refresh}
        verification={verification.data && !verification.loading ? verification.data : null}
        onDecided={(v) => {
          verification.setData(v);
          run.refresh();
        }}
        go={go}
        openRun={openRun}
        openReview={openReview}
      />
    </>
  );
}
