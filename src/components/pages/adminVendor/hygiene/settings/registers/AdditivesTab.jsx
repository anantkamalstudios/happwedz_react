// Additives register: each additive, colour or MSG used, its purpose, the
// permitted limit as written, the supplier and whether it is in use (no longer
// used = In use off; never deleted).
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton, Badge, str, text, trimmed,
} from "./shared";

const KINDS = { additive: "Additive", colour: "Colour", msg: "MSG" };

const fieldsOf = (suppliers, withInUse) => [
  { name: "name", label: "Name", kind: "text", maxLength: 120 },
  { name: "kind", label: "Type", kind: "select", options: Object.entries(KINDS).map(([value, label]) => ({ value, label })) },
  { name: "purpose", label: "Purpose", kind: "text", maxLength: 300 },
  { name: "permitted_limit", label: "Permitted limit", kind: "text", hint: "As written in the regulation or on the label.", maxLength: 200 },
  {
    name: "supplier_id",
    label: "Supplier",
    kind: "select",
    options: [{ value: "", label: "No supplier" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))],
  },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
  ...(withInUse ? [{ name: "in_use", label: "In use", kind: "checkbox" }] : []),
];
const initialOf = (a) => ({
  name: str(a?.name),
  kind: a?.kind ?? "additive",
  purpose: str(a?.purpose),
  permitted_limit: str(a?.permitted_limit),
  supplier_id: str(a?.supplier_id),
  notes: str(a?.notes),
  in_use: a?.in_use ?? true,
});
const bodyOf = (v) => ({
  name: trimmed(v.name),
  kind: v.kind,
  purpose: text(v.purpose),
  permitted_limit: text(v.permitted_limit),
  supplier_id: text(v.supplier_id),
  notes: text(v.notes),
  in_use: v.in_use === true,
});

const save = (propertyId, id, body) => registersApi.save(propertyId, "additives", "additives", id, body);

function AdditiveRow({ a, propertyId, canEdit, suppliers, changed }) {
  const [editing, setEditing] = useState(false);
  const details = [a.purpose, a.permitted_limit ? `Limit ${a.permitted_limit}` : null, a.supplier_name].filter(Boolean).join(" · ");
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{a.name}</span>
        <Badge>{KINDS[a.kind] || a.kind}</Badge>
        <Badge tone={a.in_use ? "success" : undefined}>{a.in_use ? "In use" : "Not in use"}</Badge>
      </div>
      {details ? <p className="hy-set-reg-line">{details}</p> : null}
      {canEdit && !editing ? (
        <Actions>
          <LinkButton onClick={() => setEditing(true)} label={`Edit ${a.name}`}>Edit</LinkButton>
        </Actions>
      ) : null}
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`additive-${a.id}`}
            label={`Edit ${a.name}`}
            fields={fieldsOf(suppliers.filter((s) => s.active || s.id === a.supplier_id), true)}
            initial={initialOf(a)}
            submitLabel="Save"
            resetAfter={false}
            save={async (v) => {
              await save(propertyId, a.id, bodyOf(v));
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

export default function AdditivesTab({ propertyId, canEdit, version, changed, openAdd }) {
  const q = useLoad(() => registersApi.list(propertyId, "additives"), [propertyId, version]);
  const sq = useLoad(() => registersApi.list(propertyId, "suppliers"), [propertyId, version]);
  const suppliers = sq.data?.suppliers ?? [];
  return (
    <Gate q={q}>
      {(data) => (
        <>
          <p className="hy-set-reg-intro">Every additive, food colour and MSG used, with its purpose and the permitted limit.</p>
          <EntryList title="Additives in the kitchen" empty="No additives recorded yet." count={data.additives.length}>
            {data.additives.map((a) => (
              <AdditiveRow key={a.id} a={a} propertyId={propertyId} canEdit={canEdit} suppliers={suppliers} changed={changed} />
            ))}
          </EntryList>
          {canEdit ? (
            <AddPanel title="Add an additive" open={openAdd}>
              <RegisterForm
                id="additive-new"
                label="Add an additive"
                fields={fieldsOf(suppliers.filter((s) => s.active), false)}
                initial={initialOf()}
                submitLabel="Save additive"
                save={async (v) => {
                  await save(propertyId, null, bodyOf(v));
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
