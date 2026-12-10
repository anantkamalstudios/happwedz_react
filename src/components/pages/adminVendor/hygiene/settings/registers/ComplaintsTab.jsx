// Consumer complaints: date, complainant (optional contact), how it came in,
// product, nature, category, root cause, corrective and preventive action.
// Open → Investigating → Closed (closing needs the root cause and the
// corrective action: the API says which is missing); open more than 7 days is
// flagged; a corrective action can be created from a complaint.
import React, { useState } from "react";
import { useLoad, fieldErrors } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, str, text, trimmed, today, day, errorText,
} from "./shared";

const CHANNELS = {
  in_person: "In person",
  phone: "Phone",
  email: "Email",
  online_review: "Online review",
  delivery_app: "Delivery app",
  social_media: "Social media",
  other: "Other",
};
const CATEGORIES = {
  foreign_matter: "Foreign matter",
  quality_taste: "Quality or taste",
  illness: "Illness",
  hygiene: "Hygiene",
  allergen: "Allergen",
  labelling: "Labelling",
  service: "Service",
  other: "Other",
};
const STATUSES = { open: "Open", investigating: "Investigating", closed: "Closed" };
const STATUS_TONE = { open: "warning", investigating: "warning", closed: "success" };

const FIELDS = [
  { name: "received_on", label: "Received on", kind: "date" },
  { name: "channel", label: "How it came in", kind: "select", options: Object.entries(CHANNELS).map(([value, label]) => ({ value, label })) },
  { name: "category", label: "Category", kind: "select", options: Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })) },
  { name: "product", label: "Product or dish", kind: "text", maxLength: 120 },
  { name: "nature", label: "What was the complaint?", kind: "textarea", maxLength: 1000 },
  { name: "complainant_name", label: "Complainant (optional)", kind: "text", maxLength: 120 },
  { name: "complainant_contact", label: "Contact (optional)", kind: "text", hint: "Phone or email, only if the person agreed to share it.", maxLength: 120 },
  { name: "root_cause", label: "Root cause", kind: "textarea", maxLength: 2000 },
  { name: "corrective_action", label: "Corrective action", kind: "textarea", maxLength: 2000 },
  { name: "preventive_action", label: "Preventive action", kind: "textarea", maxLength: 2000 },
];

const initialOf = (c) => ({
  received_on: c?.received_on ?? today(),
  channel: c?.channel ?? "in_person",
  category: c?.category ?? "quality_taste",
  product: str(c?.product),
  nature: str(c?.nature),
  complainant_name: str(c?.complainant_name),
  complainant_contact: str(c?.complainant_contact),
  root_cause: str(c?.root_cause),
  corrective_action: str(c?.corrective_action),
  preventive_action: str(c?.preventive_action),
});

const bodyOf = (v) => ({
  received_on: typeof v.received_on === "string" ? v.received_on : "",
  channel: v.channel,
  category: v.category,
  product: text(v.product),
  nature: trimmed(v.nature),
  complainant_name: text(v.complainant_name),
  complainant_contact: text(v.complainant_contact),
  root_cause: text(v.root_cause),
  corrective_action: text(v.corrective_action),
  preventive_action: text(v.preventive_action),
});

const save = (propertyId, id, body) => registersApi.save(propertyId, "complaints", "complaints", id, body);

function ActionCreator({ c, changed }) {
  const [open, setOpen] = useState(false);
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!open) return <LinkButton onClick={() => setOpen(true)}>Create a corrective action</LinkButton>;
  const dueError = fieldErrors(error).due_on;
  return (
    <InlineBox>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`complaint-${c.id}-due`}>Corrective action due on</label>
        <input id={`complaint-${c.id}-due`} type="date" className="hy-input" value={due} onChange={(e) => setDue(e.target.value)} />
        {dueError ? <div className="hy-field-error">{dueError}</div> : null}
      </div>
      {error && !dueError ? <div className="hy-alert">{errorText(error)}</div> : null}
      <div className="hy-set-inline">
        <button
          type="button"
          className="hy-btn hy-btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await registersApi.complaintAction(c.id, due);
              setOpen(false);
              changed();
            } catch (err) {
              setError(err);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Creating…" : "Create"}
        </button>
        <button type="button" className="hy-btn" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </InlineBox>
  );
}

function ComplaintRow({ c, propertyId, canEdit, changed, go }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const name = c.product ? `${c.product}: ${c.nature}` : c.nature;
  const move = async (to) => {
    setBusy(true);
    setError(null);
    try {
      await registersApi.complaintStatus(c.id, to);
      changed();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const errors = fieldErrors(error);
  const missing = [errors.root_cause, errors.corrective_action].filter(Boolean);
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{day(c.received_on)}</span>
        <Badge tone={STATUS_TONE[c.status]}>{STATUSES[c.status]}</Badge>
        {c.overdue ? <Badge tone="danger">Open {c.days_open ?? 0} days</Badge> : null}
      </div>
      <p className="hy-set-reg-line is-ink">{name}</p>
      <p className="hy-set-reg-line">
        {CATEGORIES[c.category] || c.category} · {CHANNELS[c.channel] || c.channel}
        {c.complainant_name ? ` · ${c.complainant_name}` : ""}
        {c.complainant_contact ? ` (${c.complainant_contact})` : ""}
      </p>
      {c.root_cause ? <p className="hy-set-reg-line">Root cause: {c.root_cause}</p> : null}
      {c.corrective_action ? <p className="hy-set-reg-line">Corrective action: {c.corrective_action}</p> : null}
      {c.preventive_action ? <p className="hy-set-reg-line">Preventive action: {c.preventive_action}</p> : null}
      <Actions>
        {c.action_id ? <LinkButton onClick={() => go("actions", { id: c.action_id })}>Open the corrective action</LinkButton> : null}
        {canEdit && c.status === "open" ? <LinkButton onClick={() => move("investigating")} disabled={busy}>Start investigating</LinkButton> : null}
        {canEdit && c.status !== "closed" ? <LinkButton onClick={() => move("closed")} disabled={busy}>Close</LinkButton> : null}
        {canEdit && c.status === "closed" ? <LinkButton onClick={() => move("investigating")} disabled={busy}>Reopen</LinkButton> : null}
        {canEdit && !editing ? <LinkButton onClick={() => setEditing(true)} label={`Edit ${name}`}>Edit</LinkButton> : null}
      </Actions>
      {canEdit && !c.action_id ? <ActionCreator c={c} changed={changed} /> : null}
      {error ? <div className="hy-alert">{missing.length ? missing.join(" ") : errorText(error)}</div> : null}
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`complaint-${c.id}`}
            label={`Edit ${name}`}
            fields={FIELDS}
            initial={initialOf(c)}
            submitLabel="Save"
            resetAfter={false}
            save={async (v) => {
              await save(propertyId, c.id, bodyOf(v));
              changed();
            }}
            onDone={() => {
              // The root cause and action are saved now: the Close error no longer applies.
              setError(null);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </InlineBox>
      ) : null}
    </Row>
  );
}

export default function ComplaintsTab({ propertyId, canEdit, version, changed, openAdd, go }) {
  const q = useLoad(() => registersApi.list(propertyId, "complaints"), [propertyId, version]);
  return (
    <Gate q={q}>
      {(data) => {
        const open = data.complaints.filter((c) => c.status !== "closed");
        const closed = data.complaints.filter((c) => c.status === "closed");
        const rows = (list) =>
          list.map((c) => <ComplaintRow key={c.id} c={c} propertyId={propertyId} canEdit={canEdit} changed={changed} go={go} />);
        return (
          <>
            <p className="hy-set-reg-intro">
              Every consumer complaint with its root cause and what was done. A complaint is closed only with the root cause and the corrective action; one open more than 7 days is flagged.
            </p>
            <EntryList title="Open complaints" empty="No open complaints." count={open.length}>{rows(open)}</EntryList>
            {canEdit ? (
              <AddPanel title="Record a complaint" open={openAdd}>
                <RegisterForm
                  id="complaint-new"
                  label="Record a complaint"
                  fields={FIELDS}
                  initial={initialOf()}
                  submitLabel="Save complaint"
                  save={async (v) => {
                    await save(propertyId, null, bodyOf(v));
                    changed();
                  }}
                />
              </AddPanel>
            ) : null}
            <EntryList title="Closed complaints" empty="No closed complaints yet." count={closed.length}>{rows(closed)}</EntryList>
          </>
        );
      }}
    </Gate>
  );
}
