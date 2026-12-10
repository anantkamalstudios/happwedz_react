// Reports → Daily completion, Logs and Monthly reports.
// HygieneTrack: GET reports/daily-completion?property_id&from&to,
// GET logs/categories/:key?property_id&page&page_size, GET reports/monthly,
// GET reports/monthly/:id/file.
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  Loaded,
  Field,
  Empty,
  addDays,
  isoDay,
  fmtTime,
  qs,
  fmtDay,
  DownloadButton,
} from "../settings/common";
import { RunStatusBadge, Section, Tabs, roundScore } from "./reportParts";

// ---------------- Daily completion ----------------

const rangeLabel = (from, to) => (from === to ? fmtDay(from) : `${fmtDay(from)} to ${fmtDay(to)}`);

const PERIODS = [7, 30, 90, 180, 365];

/** A day's state: 95 %+ done, 75–94 %, under 75 %, or nothing finished yet. */
function dayState(d) {
  const closed = d.due - d.open;
  if (closed <= 0) return "none";
  const pct = d.done / closed;
  return pct >= 0.95 ? "good" : pct >= 0.75 ? "partial" : "missed";
}
const FILL = { good: "var(--hy-green)", partial: "#f0a020", missed: "var(--hy-red)", none: "var(--hy-line)" };
const STATE_TEXT = { good: "all done", partial: "partly done", missed: "missed checklists", none: "no data" };

const dayText = (d) =>
  new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

function cellLabel(d) {
  const state = dayState(d);
  if (state === "none") {
    return d.due > 0
      ? `${dayText(d.day)}: ${d.due} ${d.due === 1 ? "checklist" : "checklists"} still open`
      : `${dayText(d.day)}: nothing was due`;
  }
  const pct = Math.round((d.done / (d.due - d.open)) * 100);
  return `${dayText(d.day)}: ${d.done} of ${d.due} finished checklists done (${pct} %), ${STATE_TEXT[state]}`;
}

export function CompletionView({ params }) {
  const [period, setPeriod] = useState(30);
  const [property, setProperty] = useState(params.get("property") || params.get("property_id") || "");
  const [table, setTable] = useState(false);
  const from = addDays(isoDay(), -(period - 1));
  const q = useLoad(() => hygieneApi.get(`reports/daily-completion${qs({ property_id: property, from })}`), [property, from]);

  return (
    <>
      <div className="hy-card">
        <div className="hy-set-filters">
          <Field label="Period" htmlFor="comp-period">
            <select id="comp-period" className="hy-select" value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
              {PERIODS.map((p) => <option key={p} value={p}>Last {p} days</option>)}
            </select>
          </Field>
          <Field label="Venue" htmlFor="comp-prop">
            <select id="comp-prop" className="hy-select" value={property} onChange={(e) => setProperty(e.target.value)}>
              <option value="">All venues</option>
              {(q.data?.properties || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <Loaded q={q}>
        {(data) => {
          const days = data.days || [];
          const nothingDue = days.every((d) => d.due === 0);
          const first = days[0] ? new Date(`${days[0].day}T00:00:00`).getDay() : 0;
          const big = days.length <= 31;
          const size = big ? 26 : 14;
          return (
            <Section title="Daily completion">
              <p className="hy-muted hy-small" style={{ margin: "0 0 10px" }}>
                Each square is one day · {rangeLabel(data.from, data.to)} · columns are weeks
              </p>
              <div style={{ overflowX: "auto", paddingBottom: 4 }}>
                <ul
                  aria-label="Daily checklist completion"
                  style={{
                    display: "grid",
                    gridAutoFlow: "column",
                    gridTemplateRows: `repeat(7, ${size}px)`,
                    gap: 3,
                    width: "max-content",
                    listStyle: "none",
                    margin: 0,
                    padding: 0,
                  }}
                >
                  {Array.from({ length: first }, (_, i) => (
                    <li key={`b${i}`} aria-hidden="true" style={{ width: size, height: size }} />
                  ))}
                  {days.map((d) => (
                    <li
                      key={d.day}
                      tabIndex={0}
                      aria-label={cellLabel(d)}
                      title={cellLabel(d)}
                      style={{ width: size, height: size, borderRadius: big ? 5 : 3, background: FILL[dayState(d)] }}
                    />
                  ))}
                </ul>
              </div>
              <ul className="hy-set-inline hy-muted hy-small" style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>
                {[
                  ["good", "All done (95 %+)"],
                  ["partial", "Partly done (75–94 %)"],
                  ["missed", "Missed (under 75 %)"],
                  ["none", "No data"],
                ].map(([k, l]) => (
                  <li key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: FILL[k] }} />
                    {l}
                  </li>
                ))}
              </ul>
              {nothingDue ? <p className="hy-muted hy-small" style={{ margin: "10px 0 0" }}>No checklists were due in this period.</p> : null}
              <button type="button" className="hy-link" style={{ marginTop: 10 }} onClick={() => setTable((v) => !v)}>
                {table ? "Hide the table" : "View as table"}
              </button>
              {table ? (
                <div className="hy-set-table-wrap" style={{ marginTop: 8 }}>
                  <table className="hy-set-table">
                    <thead>
                      <tr>
                        <th>Day</th>
                        <th>Done</th>
                        <th>Missed</th>
                        <th>Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...days].reverse().map((d) => {
                        const s = dayState(d);
                        const closed = d.due - d.open;
                        return (
                          <tr key={d.day}>
                            <td>{dayText(d.day)}</td>
                            <td>{d.done} of {d.due}</td>
                            <td>{d.missed}</td>
                            <td>
                              {s === "none"
                                ? d.due > 0 ? "Still open" : "No data"
                                : `${Math.round((d.done / closed) * 100)}% · ${STATE_TEXT[s]}`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </Section>
          );
        }}
      </Loaded>
    </>
  );
}

// ---------------- Logs (daily registers by kind) ----------------

const CATEGORIES = [
  { id: "cleaning", label: "Cleaning", intro: "Cleaning, sanitising and hygiene checks: kitchen opening and closing, deep cleaning, premises." },
  { id: "temperature", label: "Temperature", intro: "Fridge, freezer and hot-holding readings against the FSSAI limits." },
  { id: "cooking", label: "Cook · cool · reheat", intro: "Cooking, cooling, thawing, reheating, hot holding and dispatch logs with their timed checks." },
  { id: "receiving", label: "Receiving", intro: "Deliveries checked at the door: temperature, packaging, expiry and supplier." },
  { id: "water", label: "Water", intro: "Water tests, tank cleaning and the water supply." },
  { id: "pest", label: "Pest control", intro: "Pest checks and the pest-control contractor's visits." },
];
const PAGE_SIZE = 25;

function runResult(r) {
  if (r.status !== "submitted" && r.status !== "verified") return null;
  return r.has_critical ? "critical" : r.has_failures ? "failed" : "passed";
}

function Result({ run }) {
  const r = runResult(run);
  if (r === null) return <span className="hy-muted">—</span>;
  if (r === "passed") return <span className="hy-badge hy-badge-green">✓ Passed</span>;
  if (r === "failed") return <span className="hy-badge hy-badge-amber">! Failed</span>;
  return <span className="hy-badge hy-badge-red">✕ Critical</span>;
}

const when = (iso, tz) => {
  try {
    return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", ...(tz ? { timeZone: tz } : {}) });
  } catch {
    return new Date(iso).toLocaleString("en-IN");
  }
};

export function LogsView({ params, go }) {
  const initialCat = CATEGORIES.some((c) => c.id === params.get("category")) ? params.get("category") : "cleaning";
  const [category, setCategory] = useState(initialCat);
  const [property, setProperty] = useState(params.get("property") || "");
  const [page, setPage] = useState(1);
  const q = useLoad(
    () => hygieneApi.get(`logs/categories/${category}${qs({ property_id: property, page, page_size: PAGE_SIZE })}`),
    [category, property, page]
  );
  const cat = CATEGORIES.find((c) => c.id === category);
  const openRun = (id) => go("checklists", { id });

  return (
    <>
      <Tabs
        label="Logs"
        tabs={CATEGORIES}
        value={category}
        onChange={(id) => {
          setCategory(id);
          setPage(1);
        }}
      />
      <p className="hy-muted hy-small" style={{ margin: "0 0 10px" }}>{cat.intro}</p>
      <div className="hy-card">
        <div className="hy-set-filters">
          <Field label="Venue" htmlFor="log-prop">
            <select
              id="log-prop"
              className="hy-select"
              value={property}
              onChange={(e) => {
                setProperty(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All venues</option>
              {(q.data?.properties || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <Loaded q={q}>
        {(data) => {
          const startable = data.sops.filter((s) => s.on_demand && s.status === "published");
          const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
          return (
            <>
              {data.can_start && startable.length > 0 ? (
                <div className="hy-set-inline" style={{ marginBottom: 12 }}>
                  <button type="button" className="hy-btn hy-btn-primary" onClick={() => go("checklists", { start: "1" })}>
                    Start a log
                  </button>
                </div>
              ) : null}
              <div className="hy-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
                <Section
                  title="Due today"
                  aside={data.due.length > 0 ? <span className="hy-badge">{data.due.length} open</span> : null}
                >
                  <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>Open checklists of this kind today</p>
                  {data.due.length === 0 ? (
                    <p className="hy-muted hy-small" style={{ margin: 0 }}>Nothing due today.</p>
                  ) : (
                    <ul className="hy-list">
                      {data.due.map((r) => (
                        <li key={r.id} className="hy-set-item">
                          <div className="hy-set-item-main">
                            <button type="button" className="hy-link" style={{ textAlign: "left" }} onClick={() => openRun(r.id)}>{r.sop_name}</button>
                            <div className="hy-set-item-meta">
                              {[r.employee?.full_name || "Not assigned", r.property?.name].filter(Boolean).join(" · ")}
                            </div>
                          </div>
                          <div className="hy-set-item-side">
                            <RunStatusBadge status={r.status} />
                            <span className="hy-muted hy-small">due {fmtTime(r.deadline_at, r.property?.time_zone)}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
                <Section title="SOPs in this log">
                  <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>The checklists that fill this log</p>
                  {data.sops.length === 0 ? (
                    <div>
                      <p className="hy-muted hy-small">No SOP of yours belongs to this log yet.</p>
                      <button type="button" className="hy-link" onClick={() => go("sops")}>Add one from the SOP library →</button>
                    </div>
                  ) : (
                    <ul className="hy-set-inline" style={{ listStyle: "none", padding: 0, margin: 0 }}>
                      {data.sops.map((s) => (
                        <li key={s.id}>
                          <button type="button" className="hy-set-chip" style={{ cursor: "pointer" }} onClick={() => go("sops", { id: s.id })}>
                            <strong style={{ fontWeight: 600 }}>{s.name}</strong>
                            {s.on_demand ? <span className="hy-badge hy-badge-green">Started by staff</span> : null}
                            {s.status === "draft" ? <span className="hy-badge">Draft</span> : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Section>
              </div>
              <Section title="Recent entries">
                {data.total > 0 ? (
                  <p className="hy-muted hy-small" style={{ margin: "0 0 6px" }}>
                    {data.total} {data.total === 1 ? "entry" : "entries"}, newest first
                  </p>
                ) : null}
                {data.runs.length === 0 ? (
                  <p className="hy-muted hy-small" style={{ margin: 0 }}>
                    {data.sops.length === 0 ? "No entries: add an SOP to this log first." : "No entries yet."}
                  </p>
                ) : (
                  <>
                    <ul className="hy-list">
                      {data.runs.map((r) => (
                        <li key={r.id} className="hy-set-item">
                          <div className="hy-set-item-main">
                            <button type="button" className="hy-link" style={{ textAlign: "left" }} onClick={() => openRun(r.id)}>{r.sop_name}</button>
                            <div className="hy-set-item-meta">
                              {[
                                when(r.submitted_at || r.scheduled_for, r.property?.time_zone),
                                r.employee?.full_name || "Not assigned",
                                r.batch_label ? `Batch ${r.batch_label}` : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </div>
                          </div>
                          <div className="hy-set-item-side">
                            <RunStatusBadge status={r.status} />
                            <Result run={r} />
                            <span className="hy-muted hy-small">{r.photos} {r.photos === 1 ? "photo" : "photos"}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {pages > 1 ? (
                      <nav aria-label="Pages" className="hy-set-head-row" style={{ alignItems: "center", marginTop: 10 }}>
                        <button type="button" className="hy-btn hy-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                        <span className="hy-muted hy-small">Page {page} of {pages}</span>
                        <button type="button" className="hy-btn hy-btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
                      </nav>
                    ) : null}
                  </>
                )}
              </Section>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

// ---------------- Monthly reports ----------------

const monthName = (month) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

export function MonthlyReports() {
  const q = useLoad(() => hygieneApi.get("reports/monthly"), []);
  return (
    <Section title="Monthly reports">
      <p className="hy-muted hy-small" style={{ margin: "0 0 8px" }}>Monthly reports published for your business.</p>
      <Loaded q={q}>
        {(data) => {
          const reports = data?.reports || [];
          if (reports.length === 0) return <Empty>No monthly reports yet.</Empty>;
          return (
            <ul className="hy-list">
              {reports.map((m) => {
                const score = roundScore(m.score);
                const month = monthName(m.month);
                return (
                  <li key={m.id} className="hy-set-item">
                    <div className="hy-set-item-main">
                      <div className="hy-set-item-title" style={{ fontSize: 14 }}>
                        {month} · {m.property?.name || "All venues"}
                        {m.period?.complete ? "" : " (month to date)"}
                      </div>
                      {m.published_at ? (
                        <div className="hy-set-item-meta">
                          Published {new Date(m.published_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                      ) : null}
                    </div>
                    <div className="hy-set-item-side">
                      <span className="hy-badge">Score: {score === null ? "No score" : `${score}%`}</span>
                      <DownloadButton
                        className="hy-btn hy-btn-sm"
                        path={m.download_url || `reports/monthly/${m.id}/file`}
                        name={`hygiene-monthly-report-${m.month}.pdf`}
                      >
                        Download PDF
                      </DownloadButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </Loaded>
    </Section>
  );
}
