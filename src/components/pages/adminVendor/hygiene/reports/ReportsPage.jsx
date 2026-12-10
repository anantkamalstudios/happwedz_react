// Hygiene → Reports. HygieneTrack's compliance report (filters, scores, trends,
// recurring failures, checklist lists, CSV / PDF downloads), the daily
// completion, the daily logs (cleaning, temperature …) and the monthly reports.
// HygieneTrack: GET reports/compliance, GET reports/export.csv, POST reports/pdf,
// GET reports/pdf/:id, GET reports/daily-completion, GET logs/categories/:key,
// GET reports/monthly, and the FSSAI inspector pack (InspectorPack.jsx). ?from&to&property_id open the report on a summary's day.
import React, { useEffect, useMemo, useState } from "react";
import {
  hygieneApi,
  useLoad,
  ErrorBox,
  Loading,
  Empty,
  Alert,
  Field,
  errorText,
  errorStatus,
  fieldErrors,
  formError,
  qs,
  readBlobError,
} from "../settings/common";
import { FormulaNote, RunLines, ScoreBars, Section, StatTiles, Tabs, scoreText } from "./reportParts";
import { CompletionView, LogsView, MonthlyReports } from "./ReportViews";
import InspectorPack from "./InspectorPack";
import "../settings/settings.css";

const MAX_RANGE_DAYS = 366;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[0-9a-f-]{36}$/i;
const CSV_TYPES = [
  ["runs", "CSV: Checklists"],
  ["answers", "CSV: Answers"],
  ["item_results", "CSV: Item results"],
];

/** A From after To, or a range over 366 days, is named under the date field before asking. */
export function rangeProblem(from, to) {
  if (!from || !to) return null;
  if (from > to) return "The To date is before the From date.";
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 + 1;
  return days > MAX_RANGE_DAYS ? "Choose at most 366 days." : null;
}

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

/** A filtered CSV gets its own file name, so two downloads do not overwrite each other. */
function csvFileName(type, filters, report) {
  const o = report.options;
  const nameOf = (list, id) => (id ? (list.find((x) => x.id === id) || {}).name : "");
  const parts = [
    nameOf(o.properties, filters.property_id),
    nameOf(o.departments, filters.department_id),
    nameOf(o.sops, filters.sop_id),
    nameOf(o.employees, filters.employee_id),
  ]
    .filter(Boolean)
    .map(slug)
    .filter(Boolean);
  return [`hygiene-${type}-${report.from}-${report.to}`, ...parts].join("-") + ".csv";
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function Downloads({ filters, report }) {
  const range = { ...filters, from: report.from, to: report.to };
  const [csvBusy, setCsvBusy] = useState("");
  const [csvFailed, setCsvFailed] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfState, setPdfState] = useState(null); // "failed" | "pending" | error object

  const downloadCsv = async (type) => {
    setCsvBusy(type);
    setCsvFailed(null);
    try {
      await hygieneApi.download(`reports/export.csv${qs({ ...range, type })}`, csvFileName(type, filters, report));
    } catch (err) {
      setCsvFailed(await readBlobError(err));
    } finally {
      setCsvBusy("");
    }
  };

  // Asks for the PDF, waits while HygieneTrack makes it (up to about a minute), then downloads it.
  const downloadPdf = async () => {
    setPdfBusy(true);
    setPdfState(null);
    try {
      const body = Object.fromEntries(Object.entries({ kind: "compliance", ...range }).filter(([, v]) => v !== "" && v != null));
      let row = await hygieneApi.post("reports/pdf", body);
      for (let i = 0; i < 30 && row.status === "pending"; i += 1) {
        await wait(2000);
        row = await hygieneApi.get(`reports/pdf/${encodeURIComponent(row.id)}`);
      }
      if (row.status === "ready") {
        await hygieneApi.download(row.download_url || `reports/pdf/${row.id}/file`, `hygiene-report-${report.from}-${report.to}.pdf`);
      } else {
        setPdfState(row.status);
      }
    } catch (err) {
      setPdfState(await readBlobError(err));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <Section title="Downloads">
      <div className="hy-set-inline">
        {CSV_TYPES.map(([type, label]) => (
          <button key={type} type="button" className="hy-btn" disabled={!!csvBusy} onClick={() => downloadCsv(type)}>
            {csvBusy === type ? "Downloading…" : label}
          </button>
        ))}
        <button type="button" className="hy-btn hy-btn-primary" disabled={pdfBusy} onClick={downloadPdf}>
          {pdfBusy ? "Making the PDF…" : "Download PDF"}
        </button>
      </div>
      <p className="hy-muted hy-small" style={{ margin: "8px 0 0" }}>The downloads use the filters above.</p>
      {csvFailed ? <Alert>{errorStatus(csvFailed) === 429 || errorStatus(csvFailed) === 402 ? errorText(csvFailed) : "The download did not work. Try again."}</Alert> : null}
      {pdfState === "failed" ? <Alert>The PDF could not be made. Please try again.</Alert> : null}
      {pdfState === "pending" ? <div className="hy-note">The PDF is still being made. Try again in a minute.</div> : null}
      {pdfState && typeof pdfState === "object" ? <Alert>{errorText(pdfState)}</Alert> : null}
    </Section>
  );
}

function Report({ report, filters, go }) {
  const o = report.overall;
  const note = (g) => `${g.runs_submitted} submitted · ${g.runs_missed} missed`;
  const openRun = (id) => go("checklists", { id });
  if (o.runs_total === 0) {
    return (
      <>
        <Empty title="No checklists in this period">Change the dates or filters, or wait until checklists have run.</Empty>
        <FormulaNote run={report.formula.run} day={report.formula.day} />
      </>
    );
  }
  const lists = [
    ["late", "Late checklists", "No late checklists."],
    ["missed", "Missed checklists", "No missed checklists."],
    ["pending", "Pending checklists", "No pending checklists."],
    ["submitted", "Submitted checklists", "No submitted checklists."],
  ];
  return (
    <>
      <p className="hy-muted hy-small" aria-live="polite" style={{ margin: "0 0 10px" }}>
        {report.from === report.to ? report.from : `${report.from} to ${report.to}`}
      </p>
      <StatTiles
        tiles={[
          { key: "score", label: "Compliance score", value: scoreText(o.score) },
          { key: "submitted", label: "Submitted", value: o.runs_submitted },
          { key: "missed", label: "Missed", value: o.runs_missed },
          { key: "late", label: "Submitted late", value: o.runs_late, hint: `${o.late_minutes} minutes late in total` },
          {
            key: "exceptions",
            label: "Problems",
            value: o.exceptions,
            hint: o.exceptions_resolved > 0 ? `${o.critical} critical · ${o.exceptions_resolved} resolved` : `${o.critical} critical`,
          },
          { key: "open", label: "Still open", value: o.runs_pending + o.runs_open_late, hint: `${o.runs_not_delivered} not delivered` },
        ]}
      />
      <div style={{ height: 12 }} />
      <FormulaNote run={report.formula.run} day={report.formula.day} />
      <div className="hy-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
        {report.by_property.length > 1 ? (
          <Section title="Score per venue">
            <ScoreBars rows={report.by_property.map((g) => ({ ...g, note: note(g) }))} />
          </Section>
        ) : null}
        <Section title="Score per department">
          {report.by_department.length === 0 ? (
            <p className="hy-muted hy-small">No department in these checklists.</p>
          ) : (
            <ScoreBars rows={report.by_department.map((g) => ({ ...g, note: note(g) }))} />
          )}
        </Section>
        <Section title="Score per SOP">
          <ScoreBars rows={report.by_sop.map((g) => ({ ...g, note: note(g) }))} />
        </Section>
        <Section title="Score per person">
          {report.by_user.length === 0 ? (
            <p className="hy-muted hy-small">No assigned person in these checklists.</p>
          ) : (
            <ScoreBars rows={report.by_user.map((g) => ({ ...g, note: note(g) }))} />
          )}
        </Section>
      </div>

      <Section title={`Trends — last 30 days (${report.trend_from} to ${report.to})`}>
        <div className="hy-set-table-wrap" tabIndex={0} role="region" aria-label="Score per SOP over the last 30 days">
          <table className="hy-set-table" style={{ minWidth: 360 }}>
            <thead>
              <tr>
                <th scope="col">SOP</th>
                <th scope="col">30-day score</th>
                <th scope="col">Submitted</th>
                <th scope="col">Missed</th>
                <th scope="col">Daily score</th>
              </tr>
            </thead>
            <tbody>
              {report.trends.sops.map((s) => (
                <tr key={s.id}>
                  <th scope="row" style={{ fontWeight: 600 }}>{s.name || "Unnamed"}</th>
                  <td>{scoreText(s.score)}</td>
                  <td>{s.runs_submitted}</td>
                  <td>{s.runs_missed}</td>
                  <td>
                    <span aria-hidden="true" style={{ display: "flex", alignItems: "flex-end", gap: 1, height: 24 }}>
                      {s.days.map((d) => (
                        <span
                          key={d.day}
                          title={`${d.day}: ${d.score === null ? "—" : Math.round(d.score)}`}
                          style={
                            d.score === null
                              ? { display: "block", width: 5, height: 3, background: "var(--hy-line)" }
                              : { display: "block", width: 5, height: `${Math.max(8, d.score)}%`, background: "var(--hy-brand)", borderRadius: "2px 2px 0 0" }
                          }
                        />
                      ))}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Recurring failures (last 30 days)">
        {report.trends.recurring.length === 0 ? (
          <p className="hy-muted hy-small" style={{ margin: 0 }}>No item failed 3 or more times in the last 30 days.</p>
        ) : (
          <ul className="hy-list">
            {report.trends.recurring.map((i) => (
              <li key={`${i.sop_id}-${i.item_key}`} className="hy-set-item">
                <div className="hy-set-item-main">
                  <div className="hy-set-item-title" style={{ fontSize: 14 }}>{`${i.sop_name} · ${i.position}. ${i.text}`}</div>
                  <div className="hy-set-item-meta">
                    Failed {i.failed} of {i.checked} times{i.critical > 0 ? ` · ${i.critical} critical` : ""}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="hy-grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))" }}>
        {lists.map(([key, title, empty]) => (
          <Section key={key} title={`${title} (${report[key].total})`}>
            <RunLines runs={report[key].runs} total={report[key].total} empty={empty} onOpen={openRun} />
          </Section>
        ))}
      </div>

      {report.can_export ? <Downloads filters={filters} report={report} /> : null}
    </>
  );
}

function ComplianceView({ params, go }) {
  const initial = {
    from: DAY.test(params.get("from") || "") ? params.get("from") : "",
    to: DAY.test(params.get("to") || "") ? params.get("to") : "",
    property_id: ID.test(params.get("property_id") || "") ? params.get("property_id") : "",
    department_id: "",
    sop_id: "",
    employee_id: "",
  };
  const [filters, setFilters] = useState(initial);
  const badRange = rangeProblem(filters.from, filters.to);
  const key = qs(filters);
  const q = useLoad(() => (badRange ? Promise.resolve(undefined) : hygieneApi.get(`reports/compliance${key}`)), [key, badRange]);
  // Keep the last good report on screen while a new filter loads.
  const [last, setLast] = useState(null);
  useEffect(() => {
    if (q.data) setLast(q.data);
  }, [q.data]);
  const data = q.data || last;
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));

  const options = data?.options;
  const departments = (options?.departments || []).filter((d) => !filters.property_id || d.property_id === filters.property_id);
  const propertyName = useMemo(() => new Map((options?.properties || []).map((p) => [p.id, p.name])), [options]);
  const withProperty = !filters.property_id && (options?.properties.length || 0) > 1;
  const departmentLabel = (d) => (withProperty && propertyName.has(d.property_id) ? `${d.name} (${propertyName.get(d.property_id)})` : d.name);

  const server = fieldErrors(q.error);
  const fromError = server.from;
  const toError = badRange || server.to;
  const filterLine = formError(q.error, ["from", "to"]);

  let body = null;
  if (badRange) body = null;
  else if (q.loading && !data) body = <Loading />;
  else if (q.error && !data) {
    body = errorStatus(q.error) === 400 ? (filterLine ? <Alert>{filterLine}</Alert> : null) : <ErrorBox error={q.error} onRetry={q.reload} />;
  } else if (data) {
    body = (
      <>
        {q.error && filterLine ? <Alert>{filterLine}</Alert> : null}
        <Report report={data} filters={filters} go={go} />
      </>
    );
  }

  return (
    <>
      <div className="hy-card">
        <div className="hy-set-filters" role="group" aria-label="Report filters">
          <Field label="From" htmlFor="rep-from" error={fromError}>
            <input id="rep-from" type="date" className="hy-input" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
          </Field>
          <Field label="To" htmlFor="rep-to" error={toError} hint="Empty: today. At most 1 year.">
            <input id="rep-to" type="date" className="hy-input" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </Field>
          <Field label="Venue" htmlFor="rep-prop">
            <select id="rep-prop" className="hy-select" value={filters.property_id} onChange={(e) => set({ property_id: e.target.value, department_id: "" })}>
              <option value="">All venues</option>
              {(options?.properties || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Department" htmlFor="rep-dept">
            <select id="rep-dept" className="hy-select" value={filters.department_id} onChange={(e) => set({ department_id: e.target.value })}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{departmentLabel(d)}</option>)}
            </select>
          </Field>
          <Field label="SOP" htmlFor="rep-sop">
            <select id="rep-sop" className="hy-select" value={filters.sop_id} onChange={(e) => set({ sop_id: e.target.value })}>
              <option value="">All SOPs</option>
              {(options?.sops || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Person" htmlFor="rep-person">
            <select id="rep-person" className="hy-select" value={filters.employee_id} onChange={(e) => set({ employee_id: e.target.value })}>
              <option value="">Everyone</option>
              {(options?.employees || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        {q.loading && data ? <p className="hy-muted hy-small" style={{ margin: "8px 0 0" }}>Updating…</p> : null}
      </div>
      {body}
    </>
  );
}

const TABS = [
  { id: "compliance", label: "Compliance" },
  { id: "completion", label: "Daily completion" },
  { id: "logs", label: "Logs" },
  { id: "inspector", label: "Inspector pack" },
  { id: "monthly", label: "Monthly reports" },
];

export default function ReportsPage({ go, params, status }) {
  const tab = params.get("tab") || "compliance";

  // Older links (Today) open the FSSAI self-audit from Reports: it lives in Settings here.
  useEffect(() => {
    if (tab === "self-audit") {
      const property = params.get("property") || params.get("property_id");
      go("settings", { page: "self-audit", ...(property ? { property } : {}) });
    }
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tab === "self-audit") return <Loading />;
  const active = TABS.some((t) => t.id === tab) ? tab : "compliance";
  const setTab = (id) => go("reports", id === "compliance" ? {} : { tab: id });

  return (
    <div className="hy-rep">
      <Tabs label="Reports" tabs={TABS} value={active} onChange={setTab} />
      {active === "compliance" ? <ComplianceView key={params.toString()} params={params} go={go} status={status} /> : null}
      {active === "completion" ? <CompletionView params={params} go={go} /> : null}
      {active === "logs" ? <LogsView params={params} go={go} /> : null}
      {active === "inspector" ? <InspectorPack params={params} go={go} /> : null}
      {active === "monthly" ? <MonthlyReports /> : null}
    </div>
  );
}

