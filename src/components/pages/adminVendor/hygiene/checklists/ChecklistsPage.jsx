// Checklists: the runs in tabs (Due today, In progress, Late, Submitted, To verify) with filters (venue, area,
// checklist, person, date), "Remind all late" on the Late tab, "Start a log" and "New checklist". ?id= opens one run
// (RunDetail). ?start=1 opens "Start a log"; ?tab= picks a tab. HygieneTrack: GET /runs?tab&page&page_size&property_id
// &department_id&sop_id&employee_id&date, GET /schedules/options (filter choices), POST /runs/remind-late.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { LOG_LIST_SOURCE, RUN_TABS } from "./labels";
import RunDetail from "./RunDetail";
import StartLogDrawer from "./StartLog";
import {
  Badge,
  RunStatusBadge,
  RunFlags,
  Loading,
  ErrorBox,
  Empty,
  Alert,
  Pager,
  Tabs,
  Field,
} from "./common";
import {
  PAGE_SIZE,
  useLoad,
  useAction,
  dateTime,
  plural,
} from "./util";

const TAB_KEYS = RUN_TABS.map(([k]) => k);

function RunCard({ run, onOpen }) {
  const zone = run.property?.time_zone;
  return (
    <li>
      <button type="button" className="hy-cl-card" onClick={onOpen}>
        <div style={{ minWidth: 0 }}>
          <p className="hy-cl-card-title">{run.sop_name}</p>
          <p className="hy-cl-card-line">
            {[run.property?.name, run.department?.name, run.employee?.full_name || "Not assigned"].filter(Boolean).join(" · ")}
          </p>
          {run.batch_label && <p className="hy-cl-card-line">Batch: {run.batch_label}</p>}
          <p className="hy-cl-card-muted">
            {run.submitted_at
              ? `Submitted ${dateTime(run.submitted_at, zone)}`
              : `Starts ${dateTime(run.scheduled_for, zone)} · Due by ${dateTime(run.deadline_at, zone)}`}
          </p>
          <p className="hy-cl-card-muted">
            {run.answered} of {run.item_count} answered · {plural(run.photos, "photo", "photos")}
          </p>
        </div>
        <div className="hy-cl-card-badges">
          <RunStatusBadge status={run.status} />
          <RunFlags run={run} />
          {run.log_source && <Badge>{LOG_LIST_SOURCE[run.log_source] || "Log"}</Badge>}
        </div>
      </button>
    </li>
  );
}

/** A WhatsApp reminder to everyone whose checklist is Late. */
function RemindLate({ propertyId, onDone }) {
  const remind = useAction();
  const [result, setResult] = useState(null);
  const send = async () => {
    setResult(null);
    try {
      const out = await remind.run(() =>
        hygieneApi.post("runs/remind-late", propertyId ? { property_id: propertyId } : {})
      );
      setResult(out);
      onDone();
    } catch {
      /* shown below */
    }
  };
  let text = null;
  if (result) {
    text =
      result.late === 0
        ? "No checklist is late right now."
        : `${plural(result.sent, "person", "people")} reminded${
            result.skipped ? `, ${result.skipped} skipped (reminded in the last 15 minutes or not on WhatsApp).` : "."
          }`;
  }
  return (
    <div className="hy-cl-banner">
      <div style={{ minWidth: 0 }}>
        <p className="hy-small" style={{ fontWeight: 600 }}>
          Remind everyone who is late
        </p>
        <p className="hy-muted hy-cl-xs">
          Each person with a Late checklist gets a WhatsApp reminder with a Continue button. Anyone reminded in the last
          15 minutes is skipped.
        </p>
        {text && (
          <p className="hy-small" role="status" style={{ marginTop: 4 }}>
            {text}
          </p>
        )}
        <Alert error={remind.error} />
      </div>
      <button type="button" className="hy-btn hy-btn-primary" disabled={remind.busy} onClick={send}>
        {remind.busy ? "Sending…" : "Remind all late"}
      </button>
    </div>
  );
}

function RunsList({ go, params }) {
  const initialTab = TAB_KEYS.includes(params.get("tab")) ? params.get("tab") : "due_today";
  const [filters, setFilters] = useState({
    tab: initialTab,
    property_id: "",
    department_id: "",
    sop_id: "",
    employee_id: "",
    date: "",
    page: 1,
  });
  const [startOpen, setStartOpen] = useState(params.get("start") === "1");
  const query = { tab: filters.tab, page: filters.page, page_size: PAGE_SIZE };
  for (const k of ["property_id", "department_id", "sop_id", "employee_id", "date"]) if (filters[k]) query[k] = filters[k];
  const key = JSON.stringify(query);
  const list = useLoad(() => hygieneApi.get("runs", query), key);
  const options = useLoad(() => hygieneApi.get("schedules/options"), "options");
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));

  const properties = list.data?.filters?.properties || [];
  const opts = options.data;
  const departments = (opts?.departments || []).filter((d) => !filters.property_id || d.property_id === filters.property_id);
  const tabInfo = RUN_TABS.find(([k]) => k === filters.tab);

  let body;
  if (list.loading && !list.data) body = <Loading />;
  else if (list.error) body = <ErrorBox error={list.error} onRetry={list.reload} />;
  else {
    const data = list.data;
    const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
    const to = Math.min(data.total, data.page * data.page_size);
    body =
      data.total === 0 ? (
        <Empty
          title={tabInfo[2]}
          body={
            filters.tab === "to_verify"
              ? "Submitted runs of checklists that need a manager's verification appear here."
              : "Runs appear here when a schedule creates them."
          }
          action={filters.tab === "due_today" ? { label: "Create a schedule", onClick: () => go("schedules") } : undefined}
        />
      ) : (
        <section style={{ opacity: list.loading ? 0.6 : 1 }}>
          {filters.tab === "late" && <RemindLate propertyId={filters.property_id} onDone={list.refresh} />}
          <p className="hy-cl-count" aria-live="polite">
            {from}–{to} of {data.total}
          </p>
          <ul className="hy-cl-cards">
            {data.runs.map((r) => (
              <RunCard key={r.id} run={r} onOpen={() => go("checklists", { id: r.id })} />
            ))}
          </ul>
          <Pager page={data.page} total={data.total} onPage={(page) => set({ page })} />
        </section>
      );
  }

  return (
    <>
      <div className="hy-cl-head">
        <h2 className="hy-cl-title">Checklists</h2>
        <div className="hy-cl-head-actions">
          <button type="button" className="hy-btn" onClick={() => setStartOpen(true)}>
            Start a log
          </button>
          <button type="button" className="hy-btn hy-btn-primary" onClick={() => go("sops", { new: "1" })}>
            + New checklist
          </button>
        </div>
      </div>

      <div className="hy-card" role="search" aria-label="Filter checklist runs">
        <div className="hy-cl-filters is-five">
          <Field id="cl-runs-property" label="Venue">
            <select
              id="cl-runs-property"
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
          {opts && (
            <>
              <Field id="cl-runs-department" label="Area">
                <select
                  id="cl-runs-department"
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
              <Field id="cl-runs-sop" label="Checklist (SOP)">
                <select
                  id="cl-runs-sop"
                  className="hy-select"
                  value={filters.sop_id}
                  onChange={(e) => set({ sop_id: e.target.value })}
                >
                  <option value="">All checklists</option>
                  {(opts.sops || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="cl-runs-person" label="Person">
                <select
                  id="cl-runs-person"
                  className="hy-select"
                  value={filters.employee_id}
                  onChange={(e) => set({ employee_id: e.target.value })}
                >
                  <option value="">Everyone</option>
                  {(opts.employees || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <Field id="cl-runs-date" label="Date" hint="Empty: today for Due today, any date for the other tabs.">
            <input
              id="cl-runs-date"
              type="date"
              className="hy-input"
              value={filters.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </Field>
        </div>
      </div>

      <Tabs
        label="Checklist runs"
        items={RUN_TABS.map(([k, label]) => [k, label])}
        selected={filters.tab}
        onSelect={(tab) => set({ tab })}
      />
      {body}

      {startOpen && (
        <StartLogDrawer
          onClose={() => setStartOpen(false)}
          openRun={(id) => go("checklists", { id })}
          go={go}
        />
      )}
    </>
  );
}

export default function ChecklistsPage({ go, params }) {
  const id = params.get("id");
  if (id) return <RunDetail key={id} id={id} go={go} from="checklists" />;
  return <RunsList go={go} params={params} />;
}
