// Parts of the checklist (run) screen: "How far along" (the whole occurrence, and who does which item when several
// people share it), the log panel (how a log began, its batch, follow-up checks), "Share the report" (a 7-day public
// link and the PDF) and the WhatsApp messages as a chat.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { FREQUENCIES, LOG_CLOSED, LOG_SOURCES, MESSAGE_STATUS, RUN_STATUS } from "./labels";
import {
  RunStatusBadge,
  Alert,
  Info,
  Success,
} from "./common";
import {
  DEFAULT_ZONE,
  enc,
  useLoad,
  useAction,
  dateTime,
  timeOnly,
  dayOnly,
} from "./util";

/** Where HygieneTrack serves public report links ("/r/<token>"); people outside HappyWedz open them. */
const PUBLIC_REPORT_ORIGIN = "https://hygienetrack.in";

const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
export const Initials = ({ name }) => (
  <span className="hy-cl-avatar" aria-hidden="true">
    {initials(name)}
  </span>
);

function clock(hhmm) {
  if (!/^\d{2}:\d{2}$/.test(hhmm || "")) return hhmm || "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

const shortWhen = (iso, zone) => {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: zone || DEFAULT_ZONE,
    }).format(new Date(iso));
  } catch {
    return dateTime(iso, zone);
  }
};

/** One SOP occurrence: repeat, venue, due time, one progress bar and, when shared, who does each item. */
export function RunGroupView({ detail, group, openRun }) {
  const run = detail.run;
  const zone = run.property?.time_zone;
  const percent = group.item_count > 0 ? Math.round((group.done_count / group.item_count) * 100) : 0;
  const nameOf = new Map(group.people.filter((p) => p.employee).map((p) => [p.employee.id, p.employee.full_name]));
  const schedule = group.schedule;
  const repeat = schedule && FREQUENCIES[schedule.frequency] ? `${FREQUENCIES[schedule.frequency]} at ${clock(schedule.start_time)}` : null;
  const shared = group.people.length > 1;
  const groupDue = shared && group.deadline_at !== run.deadline_at ? shortWhen(group.deadline_at, zone) : null;
  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">How far along</h3>
      <div className="hy-cl-inline" style={{ marginBottom: 12 }}>
        {repeat && <span className="hy-cl-chip">{repeat}</span>}
        {run.property && <span className="hy-cl-chip">{run.property.name}</span>}
        <span className="hy-cl-chip">Due {shortWhen(run.deadline_at, zone)}</span>
        {groupDue && <span className="hy-cl-chip">Shared checklist due {groupDue}</span>}
      </div>
      <div className="hy-cl-split">
        <span className="hy-stat" style={{ fontSize: 24 }}>
          {percent}% done
        </span>
        <span className="hy-muted hy-small">
          {group.done_count} of {group.item_count} items done
        </span>
      </div>
      <div
        className="hy-cl-progress"
        role="progressbar"
        aria-label="Items done"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        style={{ margin: "8px 0" }}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      <RunStatusBadge status={group.status} />

      {shared && (
        <>
          <h4 className="hy-cl-h4" style={{ marginTop: 14 }}>
            Items and who does them
          </h4>
          <ol className="hy-cl-rows">
            {group.steps.map((step) => (
              <li key={step.key} className="hy-cl-row-item">
                <p className="hy-small hy-cl-wrap">
                  <span className="hy-muted">{step.position}.</span> {step.text?.en}
                </p>
                {step.people.map((p) => {
                  const name = (p.employee_id && nameOf.get(p.employee_id)) || "Not assigned";
                  return (
                    <div key={p.run_id} className="hy-cl-inline hy-small">
                      <Initials name={name} />
                      <span>{name}</span>
                      <span className="hy-muted">
                        · {p.done ? (p.result === "skipped" ? "Skipped" : "Done") : "To do"}
                      </span>
                    </div>
                  );
                })}
              </li>
            ))}
          </ol>
          <h4 className="hy-cl-h4" style={{ marginTop: 14 }}>
            People
          </h4>
          <ul className="hy-list">
            {group.people.map((p) => {
              const name = p.employee?.full_name || "Not assigned";
              return (
                <li key={p.id} className="hy-cl-inline hy-small" style={{ padding: "6px 0" }}>
                  <Initials name={name} />
                  <strong>{name}</strong>
                  <RunStatusBadge status={p.status} />
                  <span className="hy-muted">
                    {p.answered} of {p.item_count} items
                  </span>
                  {p.id === run.id ? (
                    <span className="hy-muted">(this checklist)</span>
                  ) : (
                    <button type="button" className="hy-cl-link-btn" onClick={() => openRun(p.id)}>
                      Open {name}'s checklist
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** How a log began, its batch, the check it follows and its follow-up checks; why it was closed. */
export function RunLogPanel({ log, zone, status, statusReason, openRun }) {
  const closed = status === "cancelled" && LOG_CLOSED[statusReason] ? LOG_CLOSED[statusReason] : null;
  if (!log && !closed) return null;
  const facts = [];
  if (log?.source) facts.push(["Started", LOG_SOURCES[log.source] || log.source]);
  if (log?.batch_label) facts.push(["Batch", log.batch_label]);
  if (log?.started_by) facts.push(["Started by", log.started_by]);
  if (log?.second_reheat_allowed_by) facts.push(["Second reheat allowed by", log.second_reheat_allowed_by]);
  if (log?.parent) {
    facts.push([
      "Follow-up of",
      <button key="p" type="button" className="hy-cl-link-btn" onClick={() => openRun(log.parent.id)}>
        {log.parent.submitted_at
          ? `${log.parent.sop_name}, submitted ${dateTime(log.parent.submitted_at, zone)}`
          : log.parent.sop_name}
      </button>,
    ]);
  }
  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">Log</h3>
      {closed && <Alert>{closed}</Alert>}
      {facts.length > 0 && (
        <dl className="hy-cl-facts">
          {facts.map(([k, v]) => (
            <div key={k} className="hy-cl-fact">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {log?.follow_ups?.length > 0 && (
        <>
          <h4 className="hy-cl-h4" style={{ marginTop: 12 }}>
            Follow-up checks
          </h4>
          <ul className="hy-list">
            {log.follow_ups.map((f) => (
              <li key={f.id} className="hy-cl-inline" style={{ padding: "4px 0" }}>
                <button type="button" className="hy-cl-link-btn hy-small" onClick={() => openRun(f.id)}>
                  {f.sop_name} · {dateTime(f.scheduled_for, zone)}
                </button>
                {RUN_STATUS[f.status] && <RunStatusBadge status={f.status} />}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A 7-day report link (one live link per checklist; withdraw it here) and the PDF. */
export function ShareReport({ runId }) {
  const links = useLoad(() => hygieneApi.get(`reports/links?run_id=${enc(runId)}`), runId);
  const create = useAction();
  const revoke = useAction();
  const pdf = useAction();
  const [made, setMade] = useState(null);
  const [copied, setCopied] = useState(null);
  const [withdrawn, setWithdrawn] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const live = links.data?.links || [];
  const link = live[0] || (made && !withdrawn ? made : null);
  const url = link ? `${PUBLIC_REPORT_ORIGIN}${link.path}` : "";

  const copy = async (path) => {
    try {
      await navigator.clipboard.writeText(`${PUBLIC_REPORT_ORIGIN}${path}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    setCopied(null);
    setWithdrawn(false);
    revoke.reset();
    if (live[0]) return copy(live[0].path);
    try {
      const out = await create.run(() => hygieneApi.post("reports/links", { kind: "run", run_id: runId }));
      setMade(out);
      await copy(out.path);
      links.refresh();
    } catch {
      /* shown below */
    }
  };
  const withdraw = async () => {
    const ids = new Set(live.map((l) => l.id));
    if (made) ids.add(made.id);
    try {
      await revoke.run(async () => {
        for (const id of ids) await hygieneApi.post(`reports/links/${enc(id)}/revoke`, {});
      });
      setWithdrawn(true);
      setCopied(null);
      setMade(null);
      links.refresh();
    } catch {
      /* shown below */
    }
  };
  const downloadPdf = async () => {
    setPdfFailed(false);
    try {
      await pdf.run(async () => {
        let row = await hygieneApi.post("reports/pdf", { kind: "run", run_id: runId });
        for (let i = 0; i < 30 && row?.status === "pending"; i += 1) {
          await wait(2000);
          row = await hygieneApi.get(`reports/pdf/${enc(row.id)}`);
        }
        if (row?.status === "ready" && row.download_url) await hygieneApi.download(row.download_url, "checklist-report.pdf");
        else setPdfFailed(true);
      });
    } catch {
      /* shown below */
    }
  };

  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">Share the report</h3>
      <p className="hy-muted hy-small">
        A report link opens this checklist's report on a phone without logging in, for 7 days.
      </p>
      <div className="hy-cl-actions">
        <button type="button" className="hy-btn hy-btn-primary" disabled={create.busy || links.loading} onClick={share}>
          {create.busy ? "Making the link…" : link ? "Copy report link" : "Share report link"}
        </button>
        <button type="button" className="hy-btn" disabled={pdf.busy} onClick={downloadPdf}>
          {pdf.busy ? "Making the PDF…" : "Download PDF"}
        </button>
      </div>
      <Alert error={create.error} />
      <Alert error={pdf.error} />
      {pdfFailed && <Alert>The PDF could not be made. Please try again.</Alert>}
      {link && (
        <div style={{ marginTop: 10 }}>
          {copied === true && <Success>Link copied. It works for 7 days without logging in.</Success>}
          {copied === false && <Info>Copy the link below.</Info>}
          <label className="hy-label" htmlFor={`cl-share-${runId}`}>
            Report link
          </label>
          <input
            id={`cl-share-${runId}`}
            className="hy-input"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
          {link.expires_at && <p className="hy-muted hy-cl-xs">Works until {dateTime(link.expires_at)}</p>}
          <button type="button" className="hy-link hy-small" disabled={revoke.busy} onClick={withdraw}>
            {live.length > 1 ? `Withdraw all ${live.length} links` : "Withdraw this link"}
          </button>
        </div>
      )}
      {withdrawn && !link && <Success>The link was withdrawn.</Success>}
      <Alert error={revoke.error} />
    </section>
  );
}

/** The run's WhatsApp messages: ours on the right, the staff member's on the left, a line when the day changes. */
export function ChatMessages({ messages, zone, employeeName }) {
  return (
    <ol className="hy-cl-chat" aria-label="WhatsApp messages">
      {messages.map((m, i) => {
        const out = m.direction === "outbound";
        const prev = messages[i - 1];
        const newDay = !prev || dayOnly(prev.created_at, zone) !== dayOnly(m.created_at, zone);
        const sameSender = !newDay && prev?.direction === m.direction;
        const status = MESSAGE_STATUS[m.status] || m.status;
        const ticks = m.status === "delivered" || m.status === "read" ? "✓✓" : m.status === "sent" ? "✓" : m.status === "queued" ? "◷" : "";
        return (
          <React.Fragment key={m.id}>
            {newDay && <li className="hy-cl-chat-day">{dayOnly(m.created_at, zone)}</li>}
            <li className={`hy-cl-bubble ${out ? "hy-cl-bubble-out" : "hy-cl-bubble-in"}`}>
              {!sameSender && <p className="hy-cl-bubble-from">{out ? "Cleanliness Track" : employeeName || "Staff"}</p>}
              <p className="hy-cl-pre">
                {m.body_summary ?? (m.template_key ? `Template ${m.template_key}` : "")}
              </p>
              {m.error_message && <p className="hy-field-error">{m.error_message}</p>}
              <p className="hy-cl-bubble-meta">
                <time dateTime={m.created_at}>{timeOnly(m.created_at, zone)}</time>
                {out && ticks && (
                  <span aria-hidden="true" style={m.status === "read" ? { color: "var(--hy-brand)" } : undefined}>
                    {ticks}
                  </span>
                )}
                {m.status === "failed" ? (
                  <span style={{ color: "var(--hy-red)" }}>{status}</span>
                ) : (
                  <span className="hy-cl-sr">{status}</span>
                )}
              </p>
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

