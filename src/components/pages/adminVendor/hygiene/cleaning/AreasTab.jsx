// Areas: lawn, hall, stage… each with 1 to 4 photos of how it looks when clean, and the fine for leaving it dirty.
import React, { useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import HygieneImage from "../shared/HygieneImage";
import shrinkPhoto from "../../../../../utils/shrinkPhoto";
import { Alert, Field, confirmAction } from "../settings/common";
import useSave from "./useSave";
import { COMMON_AREAS, rupees } from "./cleaningUtil";

const MAX_PHOTOS = 4;

function AreaCard({ area, setOverview }) {
  const [save, busy, , message] = useSave(setOverview);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(area.name);
  const [fine, setFine] = useState(String(area.fine_rupees || ""));
  const [label, setLabel] = useState("");
  const camera = useRef(null);
  const gallery = useRef(null);

  const add = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ok = await save(async () =>
      hygieneApi.upload(`cleaning/areas/${area.id}/photos${label.trim() ? `?label=${encodeURIComponent(label.trim())}` : ""}`, await shrinkPhoto(file))
    );
    if (ok) setLabel("");
  };
  const put = (patch) =>
    save(() => hygieneApi.put(`cleaning/areas/${area.id}`, { name: area.name, fine_rupees: area.fine_rupees, active: area.active, ...patch }));
  const saveDetails = async () => {
    if (await put({ name: name.trim(), fine_rupees: Number(fine) || 0 })) setEditing(false);
  };

  return (
    <section className={`hy-card ${area.active ? "" : "hy-clean-off"}`}>
      <div className="hy-clean-area-head">
        <div>
          <h3 className="hy-set-item-title">{area.name}</h3>
          <div className="hy-set-item-meta">
            {area.active ? (area.fine_rupees ? `Fine ${rupees(area.fine_rupees)}` : "No fine set") : "Not in use"}
          </div>
        </div>
        <div className="hy-set-inline">
          <button type="button" className="hy-btn hy-btn-sm" onClick={() => setEditing((v) => !v)}>{editing ? "Close" : "Edit"}</button>
          <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => put({ active: !area.active })}>{area.active ? "Stop using" : "Use again"}</button>
        </div>
      </div>
      <Alert>{message}</Alert>
      {editing ? (
        <div className="hy-set-form2" style={{ marginTop: 10 }}>
          <Field label="Area name"><input className="hy-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Fine if it is left dirty (₹)" hint="You approve every fine yourself.">
            <input className="hy-input" inputMode="numeric" value={fine} onChange={(e) => setFine(e.target.value.replace(/\D/g, "").slice(0, 7))} />
          </Field>
          <div><button type="button" className="hy-btn hy-btn-primary" disabled={busy || !name.trim()} onClick={saveDetails}>Save</button></div>
        </div>
      ) : null}
      <div className="hy-clean-photos" style={{ marginTop: 10 }}>
        {area.photos.map((p, i) => (
          <figure key={p.id} className="hy-clean-photo">
            <HygieneImage src={`cleaning/pictures/spot/${p.id}?size=thumb`} alt={`${area.name} when clean`} />
            <figcaption>{p.label || `View ${i + 1}`}</figcaption>
            <button
              type="button"
              className="hy-link hy-small"
              disabled={busy}
              onClick={() => confirmAction("Remove this clean photo?") && save(() => hygieneApi.del(`cleaning/areas/${area.id}/photos/${p.id}`))}
            >
              Remove
            </button>
          </figure>
        ))}
      </div>
      {area.active && area.photos.length < MAX_PHOTOS ? (
        <div className="hy-clean-add">
          <p className="hy-muted hy-small">
            {area.photos.length
              ? "Add another view if one photo does not show the whole area."
              : "Add a photo of how this area looks when it is clean."}
          </p>
          <div className="hy-set-inline">
            <input className="hy-input hy-clean-label" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name of this view (optional)" aria-label="Name of this view" />
            <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => camera.current?.click()}>{busy ? "Saving…" : "Take photo"}</button>
            <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => gallery.current?.click()}>Choose photo</button>
            <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={add} aria-label="Take a clean photo" />
            <input ref={gallery} type="file" accept="image/*" hidden onChange={add} aria-label="Choose a clean photo" />
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default function AreasTab({ overview, setOverview }) {
  const [save, busy, fields, message] = useSave(setOverview, ["name"]);
  const [name, setName] = useState("");
  const add = async (value) => {
    if (await save(() => hygieneApi.post(`cleaning/properties/${overview.property.id}/areas`, { name: value, fine_rupees: 0, active: true }))) setName("");
  };
  const have = new Set(overview.areas.map((a) => a.name.toLowerCase()));
  const offers = COMMON_AREAS.filter((n) => !have.has(n.toLowerCase()));
  return (
    <>
      <section className="hy-card">
        <h2 className="hy-set-h3">Add an area</h2>
        <form
          className="hy-set-inline"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) add(name.trim());
          }}
        >
          <input className="hy-input hy-clean-label" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Example: Lawn" aria-label="Area name" />
          <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !name.trim()}>Add</button>
        </form>
        {fields.name ? <div className="hy-field-error">{fields.name}</div> : null}
        <Alert>{message}</Alert>
        {offers.length ? (
          <div className="hy-set-inline" style={{ marginTop: 10 }}>
            {offers.map((n) => (
              <button key={n} type="button" className="hy-set-chip" disabled={busy} onClick={() => add(n)}>+ {n}</button>
            ))}
          </div>
        ) : null}
      </section>
      <div className="hy-clean-grid">
        {overview.areas.map((a) => <AreaCard key={a.id} area={a} setOverview={setOverview} />)}
      </div>
    </>
  );
}
