// Settings → Audit log: every recorded event, newest first, with who, what,
// which venue and record; values before and after per event. Filters, pages
// of 50 and a CSV download with the same filters.
// HygieneTrack: GET audit?time_zone&from&to&actor_type&actor_id&action&property_id&record_type&page&page_size,
// GET audit/export.csv (same filters).
import React, { useEffect, useState } from "react";
import { hygieneApi, useLoad, PageHead, Field, Empty, Loading, ErrorBox, DownloadButton, qs, fmtDateTime } from "./common";

const PAGE_SIZE = 50;
const EMPTY = { from: "", to: "", actor_type: "", actor_id: "", action: "", property_id: "", record_type: "", page: 1 };
const ACTOR_TYPES = [
  ["user", "A person (web)"],
  ["employee", "Staff (WhatsApp)"],
  ["system", "Cleanliness Track (automatic)"],
  ["the_dco", "Cleanliness Track support"],
];

const browserZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
};

function paramsOf(f, withPage = true) {
  const { page, ...rest } = f;
  return qs({ time_zone: browserZone(), ...rest, ...(withPage ? { page, page_size: PAGE_SIZE } : {}) });
}

/** "run.answer_corrected" → "run · answer corrected". */
const actionText = (a) => a.replace(/_/g, " ").replace(".", " · ");

function who(e) {
  if (e.actor_type === "system") return "Cleanliness Track";
  if (e.actor_type === "the_dco") return "Cleanliness Track support";
  const name = e.actor_name || "Someone";
  return e.actor_type === "employee" ? `${name} (WhatsApp)` : name;
}

function EventRow({ e }) {
  const hasValues = e.before != null || e.after != null;
  return (
    <li className="hy-set-item" style={{ display: "block" }}>
      <div className="hy-set-head-row">
        <span className="hy-set-item-title" style={{ fontSize: 14 }}>{actionText(e.action)}</span>
        <span className="hy-muted hy-small">{fmtDateTime(e.created_at)}</span>
      </div>
      <p className="hy-small" style={{ margin: "2px 0 0", wordBreak: "break-word" }}>
        {[who(e), e.property?.name, e.record_type ? `${e.record_type} ${(e.record_id || "").slice(0, 8)}` : null].filter(Boolean).join(" · ")}
      </p>
      {hasValues ? (
        <details className="hy-small" style={{ marginTop: 4 }}>
          <summary className="hy-link" style={{ display: "inline-flex", minHeight: 36, alignItems: "center", cursor: "pointer" }}>
            Show the values before and after
          </summary>
          <div className="hy-set-form2">
            {["before", "after"].map((k) => (
              <div key={k} style={{ minWidth: 0 }}>
                <p className="hy-muted" style={{ fontSize: 12, margin: "0 0 2px" }}>{k === "before" ? "Before" : "After"}</p>
                <pre className="hy-set-code" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{e[k] == null ? "—" : JSON.stringify(e[k], null, 2)}</pre>
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </li>
  );
}

export default function AuditLog({ back }) {
  const [filters, setFilters] = useState(EMPTY);
  const badRange = Boolean(filters.from && filters.to && filters.from > filters.to);
  const key = paramsOf(filters);
  const q = useLoad(() => (badRange ? Promise.resolve(undefined) : hygieneApi.get(`audit${key}`)), [key, badRange]);
  const [lastFilters, setLastFilters] = useState(null);
  useEffect(() => {
    if (q.data) setLastFilters(q.data.filters);
  }, [q.data]);
  const f = q.data?.filters || lastFilters;
  const set = (patch) => setFilters((x) => ({ ...x, ...patch, page: patch.page ?? 1 }));

  let body;
  if (badRange) body = <p className="hy-muted hy-small">The end date is before the start.</p>;
  else if (q.loading && !q.data) body = <Loading />;
  else if (q.error && !q.data) body = <ErrorBox error={q.error} onRetry={q.reload} />;
  else if (q.data) {
    const data = q.data;
    const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
    const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
    const to = Math.min(data.total, data.page * data.page_size);
    body =
      data.total === 0 ? (
        <Empty title="No events match">Change or clear the filters.</Empty>
      ) : (
        <section>
          <p className="hy-muted hy-small" aria-live="polite">Showing {from}–{to} of {data.total}</p>
          <ol className="hy-card hy-list" style={{ padding: "0 16px" }}>
            {data.events.map((e) => <EventRow key={e.id} e={e} />)}
          </ol>
          {pages > 1 ? (
            <nav aria-label="Pages" className="hy-set-inline">
              <button type="button" className="hy-btn hy-btn-sm" disabled={data.page <= 1 || q.loading} onClick={() => set({ page: data.page - 1 })}>Previous</button>
              <span className="hy-muted hy-small">Page {data.page} of {pages}</span>
              <button type="button" className="hy-btn hy-btn-sm" disabled={data.page >= pages || q.loading} onClick={() => set({ page: data.page + 1 })}>Next</button>
            </nav>
          ) : null}
        </section>
      );
  }

  return (
    <>
      <PageHead
        title="Audit log"
        subtitle="Everything that was created, changed, sent, signed in or exported, with who did it and when. Nothing here can be changed."
        onBack={back}
        backLabel="Settings"
      />
      <div className="hy-card">
        <div className="hy-set-filters" role="group" aria-label="Filter the audit log">
          <Field label="From" htmlFor="audit-from">
            <input id="audit-from" type="date" className="hy-input" value={filters.from} onChange={(e) => set({ from: e.target.value })} />
          </Field>
          <Field label="To" htmlFor="audit-to" error={badRange ? "The end date is before the start." : undefined}>
            <input id="audit-to" type="date" className="hy-input" value={filters.to} onChange={(e) => set({ to: e.target.value })} />
          </Field>
          <Field label="Who" htmlFor="audit-actor-type">
            <select id="audit-actor-type" className="hy-select" value={filters.actor_type} onChange={(e) => set({ actor_type: e.target.value, actor_id: "" })}>
              <option value="">Anyone</option>
              {ACTOR_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          {filters.actor_type === "" || filters.actor_type === "user" ? (
            <Field label="Person" htmlFor="audit-person">
              <select id="audit-person" className="hy-select" value={filters.actor_id} onChange={(e) => set({ actor_id: e.target.value })}>
                <option value="">Any person</option>
                {(f?.users || []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </Field>
          ) : null}
          <Field label="What" htmlFor="audit-action">
            <select id="audit-action" className="hy-select" value={filters.action} onChange={(e) => set({ action: e.target.value })}>
              <option value="">Anything</option>
              {(f?.actions || []).map((a) => <option key={a} value={a}>{actionText(a)}</option>)}
            </select>
          </Field>
          <Field label="Venue" htmlFor="audit-property">
            <select id="audit-property" className="hy-select" value={filters.property_id} onChange={(e) => set({ property_id: e.target.value })}>
              <option value="">All venues</option>
              {(f?.properties || []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Record" htmlFor="audit-record">
            <select id="audit-record" className="hy-select" value={filters.record_type} onChange={(e) => set({ record_type: e.target.value })}>
              <option value="">Any record</option>
              {(f?.record_types || []).map((r) => <option key={r} value={r}>{r.replace(/_/g, " ")}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ marginTop: 12 }}>
          {badRange ? (
            <button type="button" className="hy-btn" disabled>Download CSV</button>
          ) : (
            <DownloadButton path={() => `audit/export.csv${paramsOf(filters, false)}`} name="hygiene-audit-log.csv">Download CSV</DownloadButton>
          )}
        </div>
      </div>
      {body}
    </>
  );
}
