// The ready-made SOP library (HygieneTrack sops/library-browser.tsx): browse by department and business type, preview
// an SOP's items, and add it as a draft for the chosen properties (GET sop-library, GET sop-library/:id,
// POST sop-library/:id/copy).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  BUSINESS_TYPES,
  DEPARTMENT_KEYS,
  departmentLabel,
  enc,
  errText,
  fieldErrors,
  plural,
  useAction,
  useLoad,
} from "./sopShared";
import { Alert, Badge, Btn, Empty, ErrorBox, Loading, ReadOnlyItems, Select } from "./sopUi";

function CopyForm({ sop, options, onCopied, onCancel }) {
  const choices = options.properties.filter((p) =>
    options.manage.some((m) => m.property_id === p.id && m.department_keys.includes(sop.department_key))
  );
  const [ids, setIds] = useState(choices.filter((p) => p.status === "active").map((p) => p.id));
  const [problem, setProblem] = useState(null);
  const copy = useAction((body) => hygieneApi.post(`sop-library/${enc(sop.id)}/copy`, body));
  const server = fieldErrors(copy.error).property_ids;

  if (choices.length === 0)
    return <p className="hy-muted hy-small">You have no property where you can add this department's SOPs.</p>;
  return (
    <form
      className="hy-sop-confirm"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (ids.length === 0) {
          setProblem("Choose at least one property.");
          return;
        }
        setProblem(null);
        const r = await copy.run({ property_ids: ids });
        if (r.ok) onCopied(r.data.sop.id);
      }}
    >
      <p className="hy-sop-legend">Add For These Properties</p>
      {choices.map((p) => (
        <label key={p.id} className="hy-sop-check">
          <input
            type="checkbox"
            checked={ids.includes(p.id)}
            onChange={(e) => setIds(e.target.checked ? [...new Set([...ids, p.id])] : ids.filter((x) => x !== p.id))}
          />
          {p.name}
        </label>
      ))}
      {problem || server ? <div className="hy-field-error">{problem || server}</div> : null}
      {copy.error && !server ? <Alert>{errText(copy.error)}</Alert> : null}
      <p className="hy-muted hy-small">It is added as a draft of your own: changes to it never change the library.</p>
      {(sop.follow_ups || []).length > 0 ? (
        <p className="hy-muted hy-small">
          Its timed checks are copied too, as drafts (or your copies already made are linked). Publish each of them.
        </p>
      ) : null}
      <div className="hy-sop-inline">
        <Btn variant="primary" type="submit" busy={copy.busy}>
          Add As A Draft
        </Btn>
        <Btn onClick={onCancel}>Cancel</Btn>
      </div>
    </form>
  );
}

function Preview({ id }) {
  const sop = useLoad(() => hygieneApi.get(`sop-library/${enc(id)}`), id);
  if (sop.loading && !sop.data) return <p className="hy-muted hy-small">Loading…</p>;
  if (sop.error) return <ErrorBox error={sop.error} onRetry={sop.reload} />;
  return (
    <div className="hy-sop-box" style={{ marginTop: 10 }}>
      <ReadOnlyItems items={sop.data?.items || []} />
    </div>
  );
}

export default function LibraryBrowser({ options, onCopied }) {
  const [filters, setFilters] = useState({ department_key: "", business_type: "" });
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
  const library = useLoad(() => hygieneApi.get(`sop-library${query ? `?${query}` : ""}`), query);
  const [open, setOpen] = useState(null);
  const [copying, setCopying] = useState(null);
  const list = library.data || [];

  return (
    <div>
      <div className="hy-sop-two">
        <Select label="Department" value={filters.department_key} onChange={(e) => setFilters((f) => ({ ...f, department_key: e.target.value }))}>
          <option value="">All Departments</option>
          {DEPARTMENT_KEYS.map((k) => (
            <option key={k} value={k}>
              {departmentLabel(k)}
            </option>
          ))}
        </Select>
        <Select label="Suitable For" value={filters.business_type} onChange={(e) => setFilters((f) => ({ ...f, business_type: e.target.value }))}>
          <option value="">All Business Types</option>
          {Object.entries(BUSINESS_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </div>
      {library.loading && !library.data ? (
        <Loading />
      ) : library.error ? (
        <ErrorBox error={library.error} onRetry={library.reload} />
      ) : list.length === 0 ? (
        <Empty title="No ready-made SOPs here" body="Try another department or business type." />
      ) : (
        <ul className="hy-sop-list" aria-label="Ready-Made SOPs">
          {list.map((sop) => {
            const names = new Map(list.map((s) => [s.key, s.name]));
            const isCheck = list.some((s) => (s.follow_ups || []).some((f) => f.key === sop.key));
            return (
              <li key={sop.id} style={{ display: "block" }}>
                <p className="hy-sop-item-title">{sop.name}</p>
                <p className="hy-sop-inline" style={{ margin: "6px 0" }}>
                  <Badge>{departmentLabel(sop.department_key)}</Badge>
                  <Badge>{plural(sop.item_count, "item", "items")}</Badge>
                  {sop.expected_minutes != null ? <Badge>About {sop.expected_minutes} min</Badge> : null}
                  {sop.on_demand ? <Badge tone="green">Started By Staff</Badge> : null}
                  {sop.reheat_once ? <Badge tone="amber">Reheated Once</Badge> : null}
                  {isCheck ? <Badge>Timed Check</Badge> : null}
                </p>
                {sop.description ? <p className="hy-muted hy-small">{sop.description}</p> : null}
                {(sop.follow_ups || []).length > 0 ? (
                  <p className="hy-small">
                    Timed Checks:{" "}
                    {sop.follow_ups.map((f) => `${names.get(f.key) || f.key} after ${f.after_minutes} min`).join(" · ")}
                  </p>
                ) : null}
                <div className="hy-sop-inline" style={{ marginTop: 8 }}>
                  <Btn small aria-expanded={open === sop.id} onClick={() => setOpen(open === sop.id ? null : sop.id)}>
                    {open === sop.id ? "Hide Items" : "Preview"}
                  </Btn>
                  {options && onCopied ? (
                    <Btn small variant="primary" onClick={() => setCopying(copying === sop.id ? null : sop.id)}>
                      Add
                    </Btn>
                  ) : null}
                </div>
                {copying === sop.id && options ? (
                  <CopyForm sop={sop} options={options} onCopied={onCopied} onCancel={() => setCopying(null)} />
                ) : null}
                {open === sop.id ? <Preview id={sop.id} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
