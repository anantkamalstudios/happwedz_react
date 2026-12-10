// "Create corrective action": from a problem, from an item of a submitted checklist, or on its own (a venue and
// optionally an area). Title (3–200 characters), the due date and time in the venue's own time (default 24 hours from
// now), and optionally who does it; without an owner it stays Open. After saving, the new action opens.
// HygieneTrack: POST /actions, GET /actions/options?property_id=.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { ROLES } from "./labels";
import {
  Alert,
  Drawer,
  Field,
} from "./common";
import {
  DEFAULT_ZONE,
  useAction,
  serverFields,
  localToIso,
  isoToLocal,
  ownerValue,
  ownerOf,
  useOwnerOptions,
} from "./util";

const TITLE_MAX = 200;

export function OwnerOptions({ owners }) {
  return (owners || []).map((o) => (
    <option key={ownerValue(o)} value={ownerValue(o)}>
      {`${o.name} · ${o.role === "employee" ? "Staff" : ROLES[o.role] || o.role}${o.whatsapp ? " · On WhatsApp" : ""}`}
    </option>
  ));
}

/**
 * source: { kind: "exception", exceptionId, propertyId, zone, title }
 *       | { kind: "item", runId, itemKey, propertyId, zone, title }
 *       | { kind: "freehand", properties: [{id,name,time_zone}], departments: [{id,name,property_id}] }
 */
export default function CreateActionDrawer({ source, onClose, onCreated }) {
  const freehand = source.kind === "freehand" ? source : null;
  const [propertyId, setPropertyId] = useState(
    freehand ? (freehand.properties.length === 1 ? freehand.properties[0].id : "") : source.propertyId
  );
  const zone = freehand
    ? freehand.properties.find((p) => p.id === propertyId)?.time_zone || DEFAULT_ZONE
    : source.zone || DEFAULT_ZONE;
  const [departmentId, setDepartmentId] = useState("");
  const [title, setTitle] = useState(freehand ? "" : String(source.title || "").slice(0, TITLE_MAX));
  const [due, setDue] = useState(() => isoToLocal(new Date(Date.now() + 24 * 60 * 60000), zone));
  const [owner, setOwner] = useState("");
  const [problems, setProblems] = useState({});
  const options = useOwnerOptions(propertyId);
  const save = useAction();
  const server = serverFields(save.error);
  const errors = { ...server, ...problems };

  const submit = async (e) => {
    e.preventDefault();
    const dueIso = localToIso(due, zone);
    const found = {
      ...(title.trim().length >= 3 ? {} : { title: "Enter a title (at least 3 characters)." }),
      ...(dueIso && new Date(dueIso).getTime() > Date.now() ? {} : { due_at: "Choose a due date and time in the future." }),
      ...(propertyId ? {} : { property_id: "Choose the venue." }),
    };
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const base = { title: title.trim(), due_at: dueIso, owner: ownerOf(owner) };
    const body =
      source.kind === "exception"
        ? { ...base, exception_id: source.exceptionId }
        : source.kind === "item"
          ? { ...base, run_id: source.runId, item_key: source.itemKey }
          : { ...base, property_id: propertyId, department_id: departmentId || null };
    try {
      const detail = await save.run(() => hygieneApi.post("actions", body));
      onClose();
      if (detail?.action?.id) onCreated?.(detail.action.id);
    } catch {
      /* shown below */
    }
  };

  return (
    <Drawer title="Create corrective action" closeLabel="Cancel" onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">
          Say what must be fixed, by when, and who does it. Without an owner it stays Open until someone assigns it.
        </p>
        {save.error && Object.keys(server).length === 0 && <Alert error={save.error} />}
        <Field id="cl-action-title" label="What must be fixed" error={errors.title}>
          <input
            id="cl-action-title"
            className="hy-input"
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        {freehand && (
          <>
            <Field id="cl-action-property" label="Venue" error={errors.property_id}>
              <select
                id="cl-action-property"
                className="hy-select"
                value={propertyId}
                onChange={(e) => {
                  setPropertyId(e.target.value);
                  setDepartmentId("");
                  setOwner("");
                }}
              >
                <option value="">Choose a venue</option>
                {freehand.properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="cl-action-department" label="Area" error={errors.department_id}>
              <select
                id="cl-action-department"
                className="hy-select"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">No area</option>
                {freehand.departments
                  .filter((d) => d.property_id === propertyId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </Field>
          </>
        )}
        <Field id="cl-action-due" label="Due" hint={`The venue's own time (${zone}).`} error={errors.due_at}>
          <input
            id="cl-action-due"
            type="datetime-local"
            className="hy-input"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </Field>
        <Field
          id="cl-action-owner"
          label="Who does it"
          hint="They get it on WhatsApp when they are an active contact, otherwise in the app."
          error={errors.owner || errors["owner.id"]}
        >
          <select
            id="cl-action-owner"
            className="hy-select"
            value={owner}
            disabled={!propertyId}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">Nobody yet (it stays Open)</option>
            <OwnerOptions owners={options.data?.owners} />
          </select>
          {options.error && <div className="hy-field-error">Could not load the people of this venue.</div>}
        </Field>
        <div className="hy-cl-actions">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
            {save.busy ? "Creating…" : "Create"}
          </button>
          <button type="button" className="hy-btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Drawer>
  );
}
