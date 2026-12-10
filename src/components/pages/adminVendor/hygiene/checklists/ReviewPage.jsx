// Review: submitted checklists that need a manager's verification, oldest first, with a search box, submitted
// from / to dates and a Filters drawer (venue, area). Each card opens the run with Verify and Return (?id=).
// HygieneTrack: GET /review?page&page_size&search&property_id&department_id&from&to.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import RunDetail from "./RunDetail";
import {
  Badge,
  Loading,
  ErrorBox,
  Empty,
  Pager,
  Drawer,
  Field,
} from "./common";
import {
  PAGE_SIZE,
  useLoad,
  dateTime,
  plural,
} from "./util";

const EMPTY = { search: "", property_id: "", department_id: "", from: "", to: "", page: 1 };

function ReviewCard({ run, onOpen }) {
  const zone = run.property?.time_zone;
  return (
    <li>
      <button type="button" className="hy-cl-card" onClick={onOpen}>
        <div style={{ minWidth: 0 }}>
          <p className="hy-cl-card-title">{run.sop_name}</p>
          <p className="hy-cl-card-line">
            {[run.employee?.full_name, run.property?.name, run.department?.name].filter(Boolean).join(" · ")}
          </p>
          {run.submitted_at && <p className="hy-cl-card-muted">Submitted {dateTime(run.submitted_at, zone)}</p>}
        </div>
        <div className="hy-cl-card-badges">
          {run.failures > 0 && (
            <Badge tone={run.has_critical ? "red" : "amber"}>{plural(run.failures, "failure", "failures")}</Badge>
          )}
          {run.late && <Badge tone="amber">Late</Badge>}
          {run.resubmission_of_run_id && <Badge>Resubmission</Badge>}
        </div>
      </button>
    </li>
  );
}

function FilterDrawer({ filters, properties, departments, onApply, onClose }) {
  const [draft, setDraft] = useState(filters);
  const shown = departments.filter((d) => !draft.property_id || d.property_id === draft.property_id);
  // Areas of the same name in two venues get " · <venue>".
  const repeated = new Set(shown.map((d) => d.name).filter((name, i, all) => all.indexOf(name) !== i));
  const propertyName = new Map(properties.map((p) => [p.id, p.name]));
  const label = (d) => (repeated.has(d.name) && propertyName.get(d.property_id) ? `${d.name} · ${propertyName.get(d.property_id)}` : d.name);
  return (
    <Drawer title="Filter the review queue" onClose={onClose}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onApply({ property_id: draft.property_id, department_id: draft.department_id });
        }}
      >
        <Field id="cl-review-property" label="Venue">
          <select
            id="cl-review-property"
            className="hy-select"
            value={draft.property_id}
            onChange={(e) => setDraft((d) => ({ ...d, property_id: e.target.value, department_id: "" }))}
          >
            <option value="">All venues</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field id="cl-review-department" label="Area">
          <select
            id="cl-review-department"
            className="hy-select"
            value={draft.department_id}
            onChange={(e) => setDraft((d) => ({ ...d, department_id: e.target.value }))}
          >
            <option value="">All areas</option>
            {shown.map((d) => (
              <option key={d.id} value={d.id}>
                {label(d)}
              </option>
            ))}
          </select>
        </Field>
        <div className="hy-cl-actions">
          <button type="submit" className="hy-btn hy-btn-primary">
            Apply filters
          </button>
          <button type="button" className="hy-btn" onClick={() => onApply({ property_id: "", department_id: "" })}>
            Clear filters
          </button>
        </div>
      </form>
    </Drawer>
  );
}

function ReviewQueue({ go }) {
  const [filters, setFilters] = useState(EMPTY);
  const [filtering, setFiltering] = useState(false);
  const badRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const query = { page: filters.page, page_size: PAGE_SIZE };
  for (const k of ["search", "property_id", "department_id", "from", "to"]) {
    const v = String(filters[k]).trim();
    if (v) query[k] = v;
  }
  const list = useLoad(() => hygieneApi.get("review", query), JSON.stringify(query), { enabled: !badRange });
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const active = [filters.property_id, filters.department_id].filter(Boolean).length;
  const filtered = active > 0 || filters.search.trim() !== "" || filters.from !== "" || filters.to !== "";

  let body;
  if (badRange) body = <Empty title="No checklists match" body="The end date must be on or after the start date." />;
  else if (list.loading && !list.data) body = <Loading />;
  else if (list.error) body = <ErrorBox error={list.error} onRetry={list.reload} />;
  else if (list.data.total === 0) {
    body = filtered ? (
      <Empty title="No checklists match" body="Change the search or clear the filters." />
    ) : (
      <Empty title="Nothing to review" body="There are no checklists waiting for your review." />
    );
  } else {
    const data = list.data;
    body = (
      <section style={{ opacity: list.loading ? 0.6 : 1 }}>
        <p className="hy-cl-count" aria-live="polite">
          {data.total === 1 ? "1 checklist waiting for review" : `${data.total} checklists waiting for review`}
        </p>
        <ul className="hy-cl-cards">
          {data.runs.map((r) => (
            <ReviewCard key={r.id} run={r} onOpen={() => go("review", { id: r.id })} />
          ))}
        </ul>
        <Pager page={data.page} total={data.total} onPage={(page) => set({ page })} />
      </section>
    );
  }

  return (
    <>
      <div className="hy-cl-head">
        <div>
          <h2 className="hy-cl-title">Review</h2>
          <p className="hy-cl-intro">
            Submitted checklists that need a manager's verification. Verify them, or return them with a reason so they
            are done again.
          </p>
        </div>
      </div>
      <div className="hy-card" role="search" aria-label="Search and filter the review queue">
        <div className="hy-cl-filters is-wide">
          <Field id="cl-review-search" label="Search" hint="Checklist or person">
            <input
              id="cl-review-search"
              type="search"
              className="hy-input"
              maxLength={100}
              value={filters.search}
              onChange={(e) => set({ search: e.target.value })}
            />
          </Field>
          <Field id="cl-review-from" label="Submitted from">
            <input
              id="cl-review-from"
              type="date"
              className="hy-input"
              value={filters.from}
              onChange={(e) => set({ from: e.target.value })}
            />
          </Field>
          <Field
            id="cl-review-to"
            label="Submitted to"
            error={badRange ? "The end date must be on or after the start date." : undefined}
          >
            <input
              id="cl-review-to"
              type="date"
              className="hy-input"
              value={filters.to}
              onChange={(e) => set({ to: e.target.value })}
            />
          </Field>
        </div>
        <button type="button" className="hy-btn" style={{ marginTop: 10 }} onClick={() => setFiltering(true)}>
          {active > 0 ? `Filters (${active})` : "Filters"}
        </button>
      </div>
      {body}
      {filtering && (
        <FilterDrawer
          filters={filters}
          properties={list.data?.filters?.properties || []}
          departments={list.data?.filters?.departments || []}
          onApply={(patch) => {
            set(patch);
            setFiltering(false);
          }}
          onClose={() => setFiltering(false)}
        />
      )}
    </>
  );
}

export default function ReviewPage({ go, params }) {
  const id = params.get("id");
  if (id) return <RunDetail key={id} id={id} go={go} from="review" />;
  return <ReviewQueue go={go} />;
}
