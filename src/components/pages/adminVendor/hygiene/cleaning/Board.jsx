// Today: what needs a decision, and today's areas in green (clean), red (not clean) or grey (waiting).
import React, { useEffect, useState } from "react";
import hygieneApi from "../hygieneApi";
import { Loaded, fmtDay, fmtTime, useLoad } from "../settings/common";
import JobSheet from "./JobSheet";
import { areaState } from "./cleaningUtil";

/** One job with its areas as coloured chips. */
export function JobCard({ job, zone, onOpen }) {
  return (
    <button type="button" className="hy-card hy-clean-job" onClick={() => onOpen(job.id)}>
      <span className="hy-clean-job-head">
        <span className="hy-set-item-title">{job.company?.name || job.person || "Daily cleaning"}</span>
        <span className="hy-muted hy-small">
          {job.kind === "event" ? "Event" : "Daily cleaning"} · {fmtDay(job.date)}{job.shift ? ` · ${job.shift}` : ""}
        </span>
        <span className="hy-muted hy-small">
          {job.status === "cancelled" ? "Cancelled" : `Clean by ${fmtTime(job.due_at, zone)}`}
          {job.kind === "event" && job.person ? ` · ${job.person}` : ""}
        </span>
      </span>
      {job.status === "cancelled" ? null : (
        <span className="hy-clean-chips">
          {job.tasks.map((t) => {
            const s = areaState(t);
            return <span key={t.id} className={`hy-clean-chip is-${s.tone}`}>{t.area}: {s.text}</span>;
          })}
        </span>
      )}
      {job.message_problem ? <span className="hy-clean-warn">WhatsApp message not sent. Open to see why.</span> : null}
    </button>
  );
}

export default function Board({ overview, reload }) {
  const { property } = overview;
  const q = useLoad(() => hygieneApi.get(`cleaning/properties/${property.id}/board`), [property.id]);
  const [openId, setOpenId] = useState(null);
  const { reload: again } = q;
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && again(true), 60000);
    return () => clearInterval(t);
  }, [again]);

  return (
    <Loaded q={q}>
      {(board) => (
        <>
          {board.needs_you.length ? (
            <section className="hy-card hy-clean-needs">
              <h2 className="hy-set-h3">Needs you ({board.needs_you.length})</h2>
              {board.needs_you.map(({ task, ...n }) => (
                <div key={task.id} className="hy-set-item">
                  <div className="hy-set-item-main">
                    <div className="hy-set-item-title">{task.area}</div>
                    <div className="hy-set-item-meta">{n.assignee} · {fmtDay(n.date)}</div>
                  </div>
                  <div className="hy-set-item-side">
                    <span className={`hy-badge ${areaState(task).tone === "red" ? "hy-badge-red" : ""}`}>
                      {task.closed && task.fine?.status === "pending" ? "Fine to approve" : areaState(task).text}
                    </span>
                    <button type="button" className="hy-btn hy-btn-sm hy-btn-primary" onClick={() => setOpenId(n.job_id)}>
                      {task.owner_reason === "person_check" && !task.closed ? "Check photos" : "Decide"}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          ) : null}
          <h2 className="hy-set-h3">Today, {fmtDay(board.today)}</h2>
          {board.jobs.length ? (
            <div className="hy-clean-grid">
              {board.jobs.map((j) => <JobCard key={j.id} job={j} zone={property.time_zone} onOpen={setOpenId} />)}
            </div>
          ) : (
            <div className="hy-card hy-center hy-muted">No cleaning is planned for today.</div>
          )}
          {openId ? (
            <JobSheet
              jobId={openId}
              zone={property.time_zone}
              onClose={() => setOpenId(null)}
              onChanged={() => {
                again(true);
                reload();
              }}
            />
          ) : null}
        </>
      )}
    </Loaded>
  );
}
