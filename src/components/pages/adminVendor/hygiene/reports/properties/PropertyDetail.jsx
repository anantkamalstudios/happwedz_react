// One venue (HygieneTrack property): tabs Details (fields, venue head, map pin
// and geo-fence, switch on / off), Departments, Outlets, Areas, Shifts.
// GET /properties/:id; every change answers with the whole venue.
import React, { useCallback, useState } from "react";
import {
  hygieneApi,
  useLoad,
  Loading,
  ErrorBox,
  Empty,
  PageHead,
  Field,
  Success,
  errorText,
  errorStatus,
  fieldErrors,
} from "../../settings/common";
import { PropertyFields, propertyProblems, toInput, GEOFENCE } from "./PropertyFields";
import { LocationPicker, pinIsValid } from "./LocationPicker";
import { usePropertyChange, DepartmentsTab, OutletsTab, AreasTab, ShiftsTab } from "./PropertyTabs";

const TABS = [
  ["details", "Details"],
  ["departments", "Departments"],
  ["outlets", "Outlets"],
  ["areas", "Areas"],
  ["shifts", "Shifts"],
];

function FormAlert({ error }) {
  if (!error || Object.keys(fieldErrors(error)).length > 0) return null;
  return <div className="hy-alert" role="alert">{errorText(error)}</div>;
}

/** The venue's head: an active person of this venue (PATCH head_employee_id). */
function HeadSection({ detail, onDetail }) {
  const id = detail.property.id;
  const save = usePropertyChange(id, onDetail);
  const people = useLoad(
    () => hygieneApi.get("employees", { property_id: id, status: "active", page_size: 100 }),
    [id]
  );
  const current = detail.property.head_employee_id || "";
  const [value, setValue] = useState(current);
  const [saved, setSaved] = useState(false);
  const list = people.data?.employees || [];
  const server = fieldErrors(save.error);

  return (
    <section className="hy-card" aria-labelledby="property-head">
      <h2 id="property-head" className="hy-set-h3">Venue head</h2>
      <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
        The person in charge of this venue. Currently: {detail.property.head_employee?.full_name || "nobody chosen"}.
      </p>
      <FormAlert error={save.error} />
      {saved && !save.error ? <Success>Saved.</Success> : null}
      {people.error ? (
        <div className="hy-alert">{errorText(people.error)}</div>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setSaved(false);
            save
              .run("patch", "", { head_employee_id: value || null })
              .then(() => setSaved(true))
              .catch(() => {});
          }}
        >
          <Field label="Venue head" htmlFor="property-head-select" error={server.head_employee_id}>
            <select
              id="property-head-select"
              className="hy-select"
              value={value}
              disabled={people.loading}
              onChange={(e) => {
                setSaved(false);
                save.reset();
                setValue(e.target.value);
              }}
            >
              <option value="">{people.loading ? "Loading staff…" : "Nobody"}</option>
              {current && !list.some((p) => p.id === current) ? (
                <option value={current}>{detail.property.head_employee?.full_name || "Current head"}</option>
              ) : null}
              {list.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>
          </Field>
          {!people.loading && list.length === 0 ? (
            <p className="hy-muted hy-small">No active staff at this venue yet. Add them under Staff.</p>
          ) : null}
          <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy || value === current}>
            {save.busy ? "Saving…" : "Save venue head"}
          </button>
        </form>
      )}
    </section>
  );
}

/** The pin on the map and the geo-fence radius (saved apart from the details). */
function LocationSection({ detail, onDetail }) {
  const saved = detail.property;
  const save = usePropertyChange(saved.id, onDetail);
  const [pin, setPin] = useState({
    latitude: saved.latitude ?? null,
    longitude: saved.longitude ?? null,
    place_id: saved.place_id ?? null,
  });
  const [radius, setRadius] = useState(String(saved.geofence_radius_m ?? GEOFENCE.default));
  const [problem, setProblem] = useState();
  const [pinProblem, setPinProblem] = useState();
  const [done, setDone] = useState(false);
  const server = fieldErrors(save.error);

  const submit = (event) => {
    event.preventDefault();
    setDone(false);
    const r = Number(radius);
    if (!Number.isInteger(r) || r < GEOFENCE.min || r > GEOFENCE.max) {
      setPinProblem(undefined);
      setProblem(`Enter whole metres from ${GEOFENCE.min} to ${GEOFENCE.max}.`);
      return;
    }
    setProblem(undefined);
    if (!pinIsValid(pin)) {
      setPinProblem("Place the pin on the map, or enter both the latitude and the longitude.");
      return;
    }
    setPinProblem(undefined);
    save
      .run("patch", "", { latitude: pin.latitude, longitude: pin.longitude, place_id: pin.place_id, geofence_radius_m: r })
      .then(() => setDone(true))
      .catch(() => {});
  };

  return (
    <form onSubmit={submit} noValidate aria-labelledby="property-location" className="hy-card">
      <h2 id="property-location" className="hy-set-h3">Location on the map</h2>
      <FormAlert error={save.error} />
      {done && !save.error ? <Success>Location saved.</Success> : null}
      <LocationPicker
        idPrefix="property"
        pin={pin}
        address={[saved.address, saved.city, saved.state].filter(Boolean).join(", ")}
        error={pinProblem || server.latitude || server.longitude}
        onChange={(next) => {
          save.reset();
          setDone(false);
          setPin(next);
        }}
      />
      <div style={{ marginTop: 12 }}>
        <Field
          label="Geo-fence radius (metres)"
          htmlFor="property-radius"
          hint={`How far from the pin a location sent on WhatsApp still counts as at the venue: ${GEOFENCE.min}–${GEOFENCE.max} m.`}
          error={problem || server.geofence_radius_m}
        >
          <input
            id="property-radius"
            className="hy-input"
            type="number"
            inputMode="numeric"
            min={GEOFENCE.min}
            max={GEOFENCE.max}
            value={radius}
            onChange={(e) => {
              save.reset();
              setDone(false);
              setRadius(e.target.value);
            }}
          />
        </Field>
      </div>
      <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
        {save.busy ? "Saving…" : "Save location"}
      </button>
    </form>
  );
}

function DetailsTab({ detail, onDetail }) {
  const saved = detail.property;
  const update = usePropertyChange(saved.id, onDetail);
  const status = usePropertyChange(saved.id, onDetail);
  const [value, setValue] = useState({
    name: saved.name,
    business_type: saved.business_type,
    address: saved.address || "",
    city: saved.city || "",
    state: saved.state || "",
    country: saved.country,
    time_zone: saved.time_zone,
    opening_hours: saved.opening_hours || "",
  });
  const [problems, setProblems] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const active = saved.status === "active";

  const submit = (event) => {
    event.preventDefault();
    setDone(false);
    const found = propertyProblems(value);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    update.run("patch", "", toInput(value)).then(() => setDone(true)).catch(() => {});
  };

  return (
    <div>
      <form onSubmit={submit} noValidate className="hy-card">
        <FormAlert error={update.error} />
        {done && !update.error ? <Success>Saved.</Success> : null}
        <PropertyFields
          idPrefix="property"
          value={value}
          onChange={(v) => {
            update.reset();
            setDone(false);
            setValue(v);
          }}
          errors={{ ...fieldErrors(update.error), ...problems }}
        />
        <button type="submit" className="hy-btn hy-btn-primary" disabled={update.busy}>
          {update.busy ? "Saving…" : "Save changes"}
        </button>
      </form>

      <HeadSection detail={detail} onDetail={onDetail} />

      <LocationSection detail={detail} onDetail={onDetail} />

      <section aria-labelledby="property-status" className="hy-card">
        <h2 id="property-status" className="hy-set-h3">Status</h2>
        <p>{active ? "This venue is active." : "This venue is switched off."}</p>
        {status.error ? <div className="hy-alert" role="alert">{errorText(status.error)}</div> : null}
        {confirming ? (
          <div role="group" aria-label="Switch off this venue" className="hy-rep-inline-form">
            <p style={{ margin: "0 0 10px" }}>Switch off {saved.name}? You can switch it on again at any time.</p>
            <div className="hy-set-inline">
              <button
                type="button"
                className="hy-btn hy-rep-danger"
                disabled={status.busy}
                onClick={() => status.run("patch", "", { status: "inactive" }).then(() => setConfirming(false)).catch(() => {})}
              >
                {status.busy ? "Switching off…" : "Switch off"}
              </button>
              <button type="button" className="hy-btn" onClick={() => setConfirming(false)}>Keep</button>
            </div>
          </div>
        ) : active ? (
          <button type="button" className="hy-btn" onClick={() => { status.reset(); setConfirming(true); }}>
            Switch off this venue
          </button>
        ) : (
          <button
            type="button"
            className="hy-btn hy-btn-primary"
            disabled={status.busy}
            onClick={() => status.run("patch", "", { status: "active" }).catch(() => {})}
          >
            {status.busy ? "Switching on…" : "Switch on this venue"}
          </button>
        )}
      </section>
    </div>
  );
}

export default function PropertyDetail({ id, tab, onTab, onBack }) {
  const q = useLoad(() => hygieneApi.get(`properties/${encodeURIComponent(id)}`), [id]);
  const onDetail = useCallback((detail) => q.setData(detail), [q.setData]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = TABS.some(([k]) => k === tab) ? tab : "details";

  if (q.loading && q.data === undefined) {
    return (
      <>
        <PageHead title="Venue" onBack={onBack} backLabel="Venues & areas" />
        <Loading />
      </>
    );
  }
  if (q.error && q.data === undefined) {
    if (errorStatus(q.error) === 404) {
      return (
        <>
          <PageHead title="Venue" onBack={onBack} backLabel="Venues & areas" />
          <Empty
            title="Venue not found"
            action={<button type="button" className="hy-btn" onClick={onBack}>Venues & areas</button>}
          >
            It does not exist or you do not have access to it.
          </Empty>
        </>
      );
    }
    return (
      <>
        <PageHead title="Venue" onBack={onBack} backLabel="Venues & areas" />
        <ErrorBox error={q.error} onRetry={q.reload} />
      </>
    );
  }

  const detail = q.data;
  return (
    <div>
      <PageHead
        title={
          <span className="hy-set-inline" style={{ gap: 8 }}>
            {detail.property.name}
            {detail.property.status === "inactive" ? <span className="hy-badge">Inactive</span> : null}
          </span>
        }
        onBack={onBack}
        backLabel="Venues & areas"
      />
      <div className="hy-set-tabs" role="tablist" aria-label="Venue sections">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === current}
            className={`hy-set-tab ${k === current ? "is-active" : ""}`}
            onClick={() => onTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Keyed by the venue's id so forms start from the saved values. */}
      {current === "details" ? <DetailsTab key={detail.property.id} detail={detail} onDetail={onDetail} /> : null}
      {current === "departments" ? <DepartmentsTab detail={detail} onDetail={onDetail} /> : null}
      {current === "outlets" ? <OutletsTab detail={detail} onDetail={onDetail} /> : null}
      {current === "areas" ? <AreasTab detail={detail} onDetail={onDetail} /> : null}
      {current === "shifts" ? <ShiftsTab detail={detail} onDetail={onDetail} /> : null}
    </div>
  );
}
