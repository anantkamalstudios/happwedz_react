// Hygiene → Venues & areas: HygieneTrack's Properties screens inside HappyWedz.
// The list of venues (business type, place, status, what is inside) and "Add a
// venue"; ?id=<property id> opens one venue, ?tab= picks its section.
// GET/POST /properties, GET/PATCH /properties/:id and its departments, outlets,
// areas and shifts (see properties/PropertyTabs.jsx).
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  Loaded,
  Empty,
  PageHead,
  errorText,
  fieldErrors,
  clearPropertiesCache,
} from "../settings/common";
import { PropertyFields, emptyProperty, propertyProblems, toInput, businessTypeLabel } from "./properties/PropertyFields";
import PropertyDetail from "./properties/PropertyDetail";
import "../settings/settings.css";
import "./properties/properties.css";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function AddPropertyForm({ onCancel, onCreated }) {
  const [value, setValue] = useState(emptyProperty);
  const [problems, setProblems] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    const found = propertyProblems(value);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setError(null);
    try {
      const detail = await hygieneApi.post("properties", toInput(value));
      clearPropertiesCache();
      onCreated(detail);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const server = fieldErrors(error);
  return (
    <form onSubmit={submit} noValidate className="hy-card">
      <h2 className="hy-set-h3">Add a venue</h2>
      <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
        The new venue starts with the departments and shifts of its business type. You can change them afterwards.
      </p>
      {error && Object.keys(server).length === 0 ? <div className="hy-alert" role="alert">{errorText(error)}</div> : null}
      <PropertyFields idPrefix="new-property" value={value} onChange={setValue} errors={{ ...server, ...problems }} />
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Adding…" : "Add venue"}
        </button>
        <button type="button" className="hy-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function PropertyRow({ property, onOpen }) {
  const place = [property.city, property.state].filter(Boolean).join(", ");
  const c = property.counts || {};
  return (
    <li className="hy-rep-row">
      <button type="button" className="hy-rep-prop" onClick={onOpen}>
        <span className="hy-set-inline" style={{ gap: 8 }}>
          <span className="hy-rep-prop-name">{property.name}</span>
          {property.status === "inactive" ? <span className="hy-badge">Inactive</span> : null}
        </span>
        <span className="hy-rep-prop-line">
          {businessTypeLabel(property.business_type)}
          {place ? <span className="hy-muted"> · {place}</span> : null}
        </span>
        <span className="hy-muted hy-small">
          {[
            plural(c.departments || 0, "department", "departments"),
            plural(c.shifts || 0, "shift", "shifts"),
            plural(c.outlets || 0, "outlet", "outlets"),
            plural(c.areas || 0, "area", "areas"),
            plural(c.employees || 0, "person", "people"),
          ].join(" · ")}
        </span>
      </button>
    </li>
  );
}

export default function PropertiesPage({ go, params }) {
  const id = params.get("id");
  const tab = params.get("tab") || "details";
  const [adding, setAdding] = useState(false);
  const q = useLoad(() => (id ? Promise.resolve(null) : hygieneApi.get("properties")), [id]);

  if (id) {
    return (
      <div className="hy-set">
        <PropertyDetail
          key={id}
          id={id}
          tab={tab}
          onTab={(t) => go("properties", { id, tab: t })}
          onBack={() => go("properties")}
        />
      </div>
    );
  }

  return (
    <div className="hy-set">
      <PageHead
        title="Venues & areas"
        subtitle="Your venues with their departments, outlets, areas, shifts and opening hours."
      />
      <Loaded q={q}>
        {(list) => {
          const venues = list || [];
          return (
            <>
              {adding ? (
                <AddPropertyForm
                  onCancel={() => setAdding(false)}
                  onCreated={(detail) => go("properties", { id: detail.property.id })}
                />
              ) : (
                <div style={{ marginBottom: 14 }}>
                  <button type="button" className="hy-btn hy-btn-primary" onClick={() => setAdding(true)}>
                    Add venue
                  </button>
                </div>
              )}
              {venues.length === 0 ? (
                !adding ? <Empty title="No venue yet">Add your first venue.</Empty> : null
              ) : (
                <section aria-label="Your venues">
                  <ul className="hy-list hy-card hy-rep-list">
                    {venues.map((p) => (
                      <PropertyRow key={p.id} property={p} onOpen={() => go("properties", { id: p.id })} />
                    ))}
                  </ul>
                </section>
              )}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
