// Small pieces the Reports screens share: score text, stat tiles, score bars,
// run lines and the run status badge (HygieneTrack's plain-word names).
import React from "react";

export const RUN_STATUS = {
  scheduled: ["Scheduled", ""],
  sent: ["Sent", ""],
  in_progress: ["In progress", "hy-badge-amber"],
  submitted: ["Submitted", "hy-badge-green"],
  verified: ["Verified", "hy-badge-green"],
  late: ["Late", "hy-badge-red"],
  missed: ["Missed", "hy-badge-red"],
  not_delivered: ["Not delivered", "hy-badge-red"],
  cancelled: ["Cancelled", ""],
};

export function RunStatusBadge({ status }) {
  const [label, tone] = RUN_STATUS[status] || [status, ""];
  return <span className={`hy-badge ${tone}`}>{label}</span>;
}

export const roundScore = (s) => (s === null || s === undefined ? null : Math.round(s));

export function scoreText(score) {
  const r = roundScore(score);
  return r === null ? "No score" : `${r}%`;
}

export function StatTiles({ tiles }) {
  return (
    <dl className="hy-rep-stats" style={{ margin: 0 }}>
      {tiles.map((t) => (
        <div key={t.key} className="hy-rep-stat">
          <dt className="hy-rep-stat-label">{t.label}</dt>
          <dd className="hy-stat" style={{ margin: "4px 0 0", fontSize: 24 }}>{t.value}</dd>
          {t.hint ? <dd className="hy-muted hy-small" style={{ margin: 0 }}>{t.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** One score per row as a bar; the number is always written next to it. */
export function ScoreBars({ rows }) {
  return (
    <ul className="hy-list">
      {rows.map((row) => {
        const r = roundScore(row.score);
        return (
          <li key={row.id} style={{ padding: "8px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span style={{ minWidth: 0, wordBreak: "break-word", fontSize: 14 }}>
                {row.name || "Unnamed"}
                {row.note ? <span className="hy-muted" style={{ display: "block", fontSize: 12 }}>{row.note}</span> : null}
              </span>
              <strong style={{ fontSize: 14, whiteSpace: "nowrap" }}>{scoreText(row.score)}</strong>
            </div>
            <div className="hy-rep-bar" aria-hidden="true" style={{ marginTop: 4 }}>
              {r !== null && r > 0 ? <span style={{ width: `${Math.min(100, r)}%` }} /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Section({ title, children, aside }) {
  return (
    <section className="hy-card">
      <div className="hy-set-head-row" style={{ marginBottom: 8 }}>
        <h3 className="hy-set-h3" style={{ margin: 0 }}>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function FormulaNote({ run, day }) {
  if (!run && !day) return null;
  return (
    <details className="hy-card" style={{ padding: "10px 16px" }}>
      <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 14, minHeight: 32, display: "flex", alignItems: "center" }}>
        How scores are calculated
      </summary>
      {run ? <p style={{ fontSize: 14, margin: "8px 0 0" }}>{run}</p> : null}
      {day ? <p style={{ fontSize: 14, margin: "8px 0 0" }}>{day}</p> : null}
    </details>
  );
}

/** Pending / late / missed / submitted checklists, each opening its checklist. */
export function RunLines({ runs, total, empty, onOpen }) {
  if (!total) return <p className="hy-muted hy-small" style={{ margin: 0 }}>{empty}</p>;
  return (
    <>
      <ul className="hy-list">
        {runs.map((r) => (
          <li key={r.id} className="hy-set-item">
            <div className="hy-set-item-main">
              <button type="button" className="hy-link" style={{ textAlign: "left" }} onClick={() => onOpen(r.id)}>
                {r.sop_name}
              </button>
              <div className="hy-set-item-meta">
                {[r.day, r.property, r.department, r.employee || "Not assigned"].filter(Boolean).join(" · ")}
                {r.minutes_late > 0 ? ` · ${r.minutes_late} min late` : ""}
              </div>
            </div>
            <div className="hy-set-item-side">
              <RunStatusBadge status={r.status} />
              {r.score !== null && r.score !== undefined ? <span className="hy-badge">{scoreText(r.score)}</span> : null}
              {r.critical > 0 ? <span className="hy-badge hy-badge-red">{r.critical} critical</span> : null}
              {r.exceptions > 0 && !r.critical ? (
                <span className="hy-badge hy-badge-amber">{r.exceptions} {r.exceptions === 1 ? "problem" : "problems"}</span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {total > runs.length ? <p className="hy-muted hy-small" style={{ margin: "6px 0 0" }}>… and {total - runs.length} more</p> : null}
    </>
  );
}

/** Tabs as pills. */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div className="hy-set-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          className={`hy-set-tab ${t.id === value ? "is-active" : ""}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
