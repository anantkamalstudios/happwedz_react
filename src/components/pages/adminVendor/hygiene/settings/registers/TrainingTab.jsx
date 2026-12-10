// Training register: sessions (date, topic, induction / refresher / FoSTaC,
// trainer, who attended, attendance photo or certificate), each person's last
// training, and the food handlers with no training in the last 12 months.
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, FileCell, ArchiveButton, numberOrNull, str, text, trimmed, today, day,
} from "./shared";

const KINDS = { induction: "Induction", refresher: "Refresher", fostac: "FoSTaC" };

const fieldsOf = (people) => [
  { name: "held_on", label: "Date", kind: "date" },
  { name: "kind", label: "Type", kind: "select", options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) },
  { name: "topic", label: "Topic", kind: "text", maxLength: 200 },
  { name: "trainer", label: "Trainer", kind: "text", maxLength: 120 },
  { name: "duration_minutes", label: "Duration (minutes)", kind: "number" },
  {
    name: "employee_ids",
    label: "Who attended",
    kind: "checks",
    hint: people.length === 0 ? "No staff at this venue yet (Staff)." : undefined,
    options: people.map((p) => ({ value: p.employee_id, label: p.full_name })),
  },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];

const initialOf = (s) => ({
  held_on: s?.held_on ?? today(),
  kind: s?.kind ?? "induction",
  topic: str(s?.topic),
  trainer: str(s?.trainer),
  duration_minutes: s?.duration_minutes ? String(s.duration_minutes) : "",
  employee_ids: s?.attendees?.map((a) => a.id) ?? [],
  notes: str(s?.notes),
});

const bodyOf = (v) => {
  const minutes = numberOrNull(v.duration_minutes);
  return {
    held_on: typeof v.held_on === "string" ? v.held_on : "",
    kind: v.kind,
    topic: trimmed(v.topic),
    trainer: trimmed(v.trainer),
    duration_minutes: minutes === null ? null : Math.round(minutes),
    employee_ids: Array.isArray(v.employee_ids) ? v.employee_ids : [],
    notes: text(v.notes),
  };
};

const save = (propertyId, id, body) => registersApi.save(propertyId, "training", "training", id, body);

function SessionRow({ s, propertyId, canEdit, people, changed }) {
  const [editing, setEditing] = useState(false);
  const archived = s.archived_at !== null;
  const n = s.attendees.length;
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{day(s.held_on)} · {s.topic}</span>
        <Badge>{KINDS[s.kind] || s.kind}</Badge>
        {archived ? <Badge>Archived</Badge> : null}
      </div>
      <p className="hy-set-reg-line">
        Trainer: {s.trainer}
        {s.duration_minutes ? ` · ${s.duration_minutes} min` : ""}
      </p>
      <p className="hy-set-reg-line">
        {n === 1 ? "1 person" : `${n} people`} attended: {s.attendees.map((a) => a.full_name ?? "—").join(", ")}
      </p>
      <Actions>
        <FileCell register="training" id={s.id} hasFile={s.has_file} name={s.topic} canEdit={canEdit && !archived} onChanged={changed} />
        {canEdit && !archived && !editing ? <LinkButton onClick={() => setEditing(true)} label={`Edit ${s.topic}`}>Edit</LinkButton> : null}
        {canEdit && !archived ? <ArchiveButton register="training" id={s.id} name={s.topic} onChanged={changed} /> : null}
      </Actions>
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`training-${s.id}`}
            label={`Edit ${s.topic}`}
            fields={fieldsOf(people)}
            initial={initialOf(s)}
            submitLabel="Save"
            resetAfter={false}
            save={async (v) => {
              await save(propertyId, s.id, bodyOf(v));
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

export default function TrainingTab({ propertyId, canEdit, version, changed, openAdd }) {
  const q = useLoad(() => registersApi.list(propertyId, "training"), [propertyId, version]);
  return (
    <Gate q={q}>
      {(data) => {
        const live = data.sessions.filter((s) => s.archived_at === null);
        const archived = data.sessions.filter((s) => s.archived_at !== null);
        const untrained = data.untrained_food_handlers;
        return (
          <>
            <p className="hy-set-reg-intro">
              Induction, refresher and FoSTaC training with who attended. Food handlers need training at least every 12 months.
            </p>
            {untrained.length > 0 ? (
              <div className="hy-alert">
                {untrained.length === 1 ? "1 food handler has" : `${untrained.length} food handlers have`} no training in the last 12 months:{" "}
                {untrained.map((p) => p.full_name).join(", ")}
              </div>
            ) : data.people.some((p) => p.food_handler) ? (
              <div className="hy-set-success">Every food handler was trained in the last 12 months.</div>
            ) : null}
            <EntryList title="Staff and their last training" empty="No staff at this venue yet (Staff)." count={data.people.length}>
              {data.people.map((p) => (
                <Row key={p.employee_id}>
                  <div className="hy-set-reg-head">
                    <span className="hy-set-reg-name">{p.full_name}</span>
                    {p.food_handler ? <Badge>Food handler</Badge> : null}
                    {p.due ? <Badge tone={p.food_handler ? "danger" : "warning"}>Training due</Badge> : null}
                  </div>
                  <p className="hy-set-reg-line">
                    {p.last_trained_on ? `Last trained ${day(p.last_trained_on)}` : "Never trained"}
                  </p>
                </Row>
              ))}
            </EntryList>
            {canEdit ? (
              <AddPanel title="Record a training session" open={openAdd}>
                <RegisterForm
                  id="training-new"
                  label="Record a training session"
                  fields={fieldsOf(data.people)}
                  initial={initialOf()}
                  submitLabel="Save session"
                  withFile
                  save={async (v, file) => {
                    const row = await save(propertyId, null, bodyOf(v));
                    try {
                      if (file && row?.id) await registersApi.attach("training", row.id, file);
                    } finally {
                      changed();
                    }
                  }}
                />
              </AddPanel>
            ) : null}
            <EntryList title="Training sessions" empty="No training recorded yet." count={live.length}>
              {live.map((s) => (
                <SessionRow key={s.id} s={s} propertyId={propertyId} canEdit={canEdit} people={data.people} changed={changed} />
              ))}
            </EntryList>
            {archived.length > 0 ? (
              <details className="hy-card hy-set-reg-panel">
                <summary>Archived entries ({archived.length})</summary>
                <ul className="hy-list" style={{ marginTop: 8 }}>
                  {archived.map((s) => (
                    <SessionRow key={s.id} s={s} propertyId={propertyId} canEdit={canEdit} people={data.people} changed={changed} />
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        );
      }}
    </Gate>
  );
}
