// Equipment, maintenance and calibration: each piece of equipment (name, type,
// location, condition; retired = In use off) with its service and calibration
// records (date, by whom, certificate, next due date); the next due date is
// due soon 30 days before and overdue after.
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, DueBadge, FileCell, ArchiveButton, str, text, trimmed, today, day,
} from "./shared";

const TYPES = {
  fridge: "Fridge",
  freezer: "Freezer",
  cold_room: "Cold room",
  fryer: "Fryer",
  hot_holding: "Hot holding",
  probe: "Probe",
  thermometer: "Thermometer",
  other: "Other",
};
const CONDITIONS = { good: "Good", needs_repair: "Needs repair", out_of_service: "Out of service" };
const CONDITION_TONE = { good: "success", needs_repair: "warning", out_of_service: "danger" };
const RECORD_KINDS = { service: "Service", calibration: "Calibration" };
const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));

const fieldsOf = (withActive) => [
  { name: "name", label: "Name", kind: "text", maxLength: 120 },
  { name: "type", label: "Type", kind: "select", options: opts(TYPES) },
  { name: "location", label: "Location", kind: "text", maxLength: 120 },
  { name: "condition", label: "Condition", kind: "select", options: opts(CONDITIONS) },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
  ...(withActive ? [{ name: "active", label: "In use (off when retired)", kind: "checkbox" }] : []),
];
const equipmentInitial = (e) => ({
  name: str(e?.name),
  type: e?.type ?? "fridge",
  location: str(e?.location),
  condition: e?.condition ?? "good",
  notes: str(e?.notes),
  active: e?.active ?? true,
});
const equipmentBody = (v) => ({
  name: trimmed(v.name),
  type: v.type,
  location: text(v.location),
  condition: v.condition,
  notes: text(v.notes),
  active: v.active === true,
});

const RECORD_FIELDS = [
  { name: "kind", label: "Record", kind: "select", options: opts(RECORD_KINDS) },
  { name: "done_on", label: "Date", kind: "date" },
  { name: "done_by", label: "Done by", kind: "text", maxLength: 120 },
  { name: "next_due_on", label: "Next due on", kind: "date", hint: "From the service report or calibration certificate." },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];
const recordInitial = () => ({ kind: "calibration", done_on: today(), done_by: "", next_due_on: "", notes: "" });
const recordBody = (v) => ({
  kind: v.kind,
  done_on: typeof v.done_on === "string" ? v.done_on : "",
  done_by: trimmed(v.done_by),
  next_due_on: text(v.next_due_on),
  notes: text(v.notes),
});

const save = (propertyId, id, body) => registersApi.save(propertyId, "equipment", "equipment", id, body);

function EquipmentRow({ e, propertyId, canEdit, changed }) {
  const [editing, setEditing] = useState(false);
  const [recording, setRecording] = useState(false);
  const records = (e.records || []).filter((r) => r.archived_at === null);
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{e.name}</span>
        <Badge>{TYPES[e.type] || e.type}</Badge>
        <Badge tone={CONDITION_TONE[e.condition]}>{CONDITIONS[e.condition] || e.condition}</Badge>
        {!e.active ? <Badge>Retired</Badge> : null}
        <DueBadge status={e.service} label="Service" />
        <DueBadge status={e.calibration} label="Calibration" />
      </div>
      {e.location ? <p className="hy-set-reg-line">{e.location}</p> : null}
      {records.length > 0 ? (
        <ul className="hy-set-reg-sub" aria-label={`Records of ${e.name}`}>
          {records.map((r) => {
            const name = `${RECORD_KINDS[r.kind] || r.kind} · ${day(r.done_on)}`;
            return (
              <li key={r.id}>
                <div style={{ fontWeight: 600 }}>{name}</div>
                <div className="hy-muted">
                  By {r.done_by}
                  {r.next_due_on ? ` · next due ${day(r.next_due_on)}` : ""}
                </div>
                <Actions>
                  <FileCell register="equipment-records" id={r.id} hasFile={r.has_file} name={name} canEdit={canEdit} onChanged={changed} />
                  {canEdit ? <ArchiveButton register="equipment-records" id={r.id} name={name} onChanged={changed} /> : null}
                </Actions>
              </li>
            );
          })}
        </ul>
      ) : null}
      {canEdit ? (
        <Actions>
          {e.active && !recording ? (
            <LinkButton onClick={() => setRecording(true)} label={`Add a service or calibration for ${e.name}`}>
              Add a service or calibration
            </LinkButton>
          ) : null}
          {!editing ? <LinkButton onClick={() => setEditing(true)} label={`Edit ${e.name}`}>Edit</LinkButton> : null}
        </Actions>
      ) : null}
      {recording ? (
        <InlineBox>
          <RegisterForm
            id={`record-${e.id}`}
            label={`Add a service or calibration for ${e.name}`}
            fields={RECORD_FIELDS}
            initial={recordInitial()}
            submitLabel="Save record"
            withFile
            resetAfter={false}
            save={async (v, file) => {
              const row = await registersApi.equipmentRecord(e.id, recordBody(v));
              try {
                if (file && row?.id) await registersApi.attach("equipment-records", row.id, file);
              } finally {
                changed();
              }
            }}
            onDone={() => setRecording(false)}
            onCancel={() => setRecording(false)}
          />
        </InlineBox>
      ) : null}
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`equipment-${e.id}`}
            label={`Edit ${e.name}`}
            fields={fieldsOf(true)}
            initial={equipmentInitial(e)}
            submitLabel="Save"
            resetAfter={false}
            save={async (v) => {
              await save(propertyId, e.id, equipmentBody(v));
              changed();
            }}
            onDone={() => setEditing(false)}
            onCancel={() => setEditing(false)}
          />
        </InlineBox>
      ) : null}
    </Row>
  );
}

export default function EquipmentTab({ propertyId, canEdit, version, changed, openAdd }) {
  const q = useLoad(() => registersApi.list(propertyId, "equipment"), [propertyId, version]);
  return (
    <Gate q={q}>
      {(data) => (
        <>
          <p className="hy-set-reg-intro">
            Fridges, freezers, fryers, probes and thermometers with their service and calibration records. You are reminded 30 days before the next due date.
          </p>
          <EntryList title="Equipment" empty="No equipment recorded yet." count={data.equipment.length}>
            {data.equipment.map((e) => (
              <EquipmentRow key={e.id} e={e} propertyId={propertyId} canEdit={canEdit} changed={changed} />
            ))}
          </EntryList>
          {canEdit ? (
            <AddPanel title="Add equipment" open={openAdd}>
              <RegisterForm
                id="equipment-new"
                label="Add equipment"
                fields={fieldsOf(false)}
                initial={equipmentInitial()}
                submitLabel="Save equipment"
                save={async (v) => {
                  await save(propertyId, null, equipmentBody(v));
                  changed();
                }}
              />
            </AddPanel>
          ) : null}
        </>
      )}
    </Gate>
  );
}
