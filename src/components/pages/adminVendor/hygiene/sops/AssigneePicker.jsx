// The "Assign to" picker (HygieneTrack people/assignee-picker.tsx): a search box, then "You", the Property Head and one
// group per department (people in no department last). Someone who opted out of WhatsApp cannot be chosen.
// GET schedules/assignees?property_id=…
import React, { useMemo, useState } from "react";
import hygieneApi from "../hygieneApi";
import { useLoad } from "./sopShared";
import { Alert, Btn, Initials, WhatsappBadge } from "./sopUi";

const cache = new Map();

export function loadAssignees(propertyIds) {
  const ids = [...propertyIds].sort();
  const query = ids.map((id) => `property_id=${encodeURIComponent(id)}`).join("&");
  const hit = cache.get(query);
  if (hit && Date.now() - hit.at < 60000) return hit.promise;
  const promise = hygieneApi.get(`schedules/assignees?${query}`);
  cache.set(query, { at: Date.now(), promise });
  promise.catch(() => cache.delete(query));
  return promise;
}

export function useAssignees(propertyIds, enabled = true) {
  const key = [...propertyIds].sort().join(",");
  return useLoad(() => loadAssignees(propertyIds), key, enabled && propertyIds.length > 0);
}

export default function AssigneePicker({ label, value, onChange, propertyIds, disabledIds = [], noneLabel, hint, error }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const options = useAssignees(propertyIds);
  const data = options.data;
  const chosen = data?.people?.find((p) => p.id === value) || null;

  const sections = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const matches = (p) => !q || p.full_name.toLowerCase().includes(q) || (p.role || "").toLowerCase().includes(q);
    const shown = new Set();
    const take = (people) =>
      people.filter((p) => {
        if (shown.has(p.id) || !matches(p)) return false;
        shown.add(p.id);
        return true;
      });
    const several = data.properties.length > 1;
    const propertyName = new Map(data.properties.map((p) => [p.id, p.name]));
    const heads = new Set(data.properties.flatMap((p) => (p.head_employee_id ? [p.head_employee_id] : [])));
    const list = [
      { key: "you", title: "You", people: take(data.people.filter((p) => p.id === data.me)) },
      { key: "head", title: "Property Head", people: take(data.people.filter((p) => heads.has(p.id))) },
      ...data.departments.map((d) => ({
        key: d.id,
        title: several ? `${d.name} · ${propertyName.get(d.property_id) || ""}` : d.name,
        people: take(data.people.filter((p) => p.department_ids.includes(d.id))),
      })),
      { key: "others", title: "Other People", people: take(data.people) },
    ];
    return list.filter((s) => s.people.length > 0);
  }, [data, search]);

  const pick = (id) => {
    onChange(id);
    setOpen(false);
    setSearch("");
  };

  return (
    <div className="hy-field">
      <span className="hy-label">{label}</span>
      <div className="hy-sop-inline">
        {chosen ? (
          <span className="hy-sop-inline">
            <Initials name={chosen.full_name} />
            {chosen.full_name}
          </span>
        ) : (
          <span className="hy-muted hy-small">
            {value ? "Someone who no longer works here" : noneLabel || "No one chosen"}
          </span>
        )}
        <Btn small onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Close the list" : value ? "Change" : "Choose a person"}
        </Btn>
      </div>
      {hint ? <div className="hy-sop-hint">{hint}</div> : null}
      {error ? <div className="hy-field-error">{error}</div> : null}
      {open && (
        <div className="hy-sop-picker">
          <input
            type="search"
            className="hy-input"
            placeholder="Search people"
            aria-label="Search people"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {options.loading && !data ? (
            <p className="hy-muted hy-small">Loading people…</p>
          ) : options.error ? (
            <>
              <Alert>The people could not be loaded.</Alert>
              <Btn small onClick={options.reload}>
                Try again
              </Btn>
            </>
          ) : (
            <div role="radiogroup" aria-label={label}>
              {noneLabel ? (
                <label className={`hy-sop-person ${value == null ? "is-on" : ""}`}>
                  <input type="radio" checked={value == null} onChange={() => pick(null)} />
                  <span>{noneLabel}</span>
                </label>
              ) : null}
              {sections.length === 0 ? (
                <p className="hy-muted hy-small">
                  {data?.people?.length ? "No one matches your search." : "No active employees here yet. Add them in Staff."}
                </p>
              ) : (
                sections.map((section) => (
                  <div key={section.key}>
                    <p className="hy-sop-picker-group">{section.title}</p>
                    {section.people.map((p) => {
                      const optedOut = p.whatsapp_status === "opted_out";
                      const disabled = optedOut || disabledIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`hy-sop-person ${value === p.id ? "is-on" : ""} ${disabled ? "is-disabled" : ""}`}
                          title={optedOut ? "Opted out of WhatsApp, so they cannot be sent items." : undefined}
                        >
                          <input type="radio" checked={value === p.id} disabled={disabled} onChange={() => pick(p.id)} />
                          <Initials name={p.full_name} />
                          <span style={{ minWidth: 0, flex: 1 }}>
                            <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{p.full_name}</span>
                            {p.role ? <span className="hy-muted" style={{ fontSize: 12 }}>{p.role}</span> : null}
                            {optedOut ? (
                              <span className="hy-muted" style={{ display: "block", fontSize: 12 }}>
                                Opted out of WhatsApp, so they cannot be sent items.
                              </span>
                            ) : null}
                          </span>
                          {p.whatsapp_status !== "active" ? <WhatsappBadge status={p.whatsapp_status} /> : null}
                        </label>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
