// Approved suppliers (FSSAI Form 1): licence number and expiry (due soon 30
// days before, overdue after, flagged without a number), what they supply and
// their contact. A supplier is made inactive, never deleted.
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, DueBadge, str, text, trimmed,
} from "./shared";

const fieldsOf = (withActive) => [
  { name: "name", label: "Supplier name", kind: "text", maxLength: 120 },
  { name: "fssai_licence_number", label: "FSSAI licence or registration number", kind: "text", hint: "14 digits, as printed on the supplier's licence.", maxLength: 14 },
  { name: "licence_expires_on", label: "Licence valid until", kind: "date" },
  { name: "items_supplied", label: "Items supplied", kind: "text", maxLength: 500 },
  { name: "contact_name", label: "Contact person", kind: "text", maxLength: 120 },
  { name: "phone", label: "Phone", kind: "text", maxLength: 30 },
  { name: "email", label: "Email", kind: "text", maxLength: 200 },
  { name: "address", label: "Address", kind: "text", maxLength: 300 },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
  ...(withActive ? [{ name: "active", label: "Active (an approved supplier)", kind: "checkbox" }] : []),
];

const initialOf = (s) => ({
  name: str(s?.name),
  fssai_licence_number: str(s?.fssai_licence_number),
  licence_expires_on: str(s?.licence_expires_on),
  items_supplied: str(s?.items_supplied),
  contact_name: str(s?.contact_name),
  phone: str(s?.phone),
  email: str(s?.email),
  address: str(s?.address),
  notes: str(s?.notes),
  active: s?.active ?? true,
});

const bodyOf = (v) => ({
  name: trimmed(v.name),
  fssai_licence_number: text(v.fssai_licence_number),
  licence_expires_on: text(v.licence_expires_on),
  items_supplied: text(v.items_supplied),
  contact_name: text(v.contact_name),
  phone: text(v.phone),
  email: text(v.email),
  address: text(v.address),
  notes: text(v.notes),
  active: v.active === true,
});

const save = (propertyId, id, body) => registersApi.save(propertyId, "suppliers", "suppliers", id, body);

function SupplierRow({ s, propertyId, canEdit, changed }) {
  const [editing, setEditing] = useState(false);
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{s.name}</span>
        {!s.active ? <Badge>Inactive</Badge> : null}
        {s.licence_missing ? <Badge tone="danger">No FSSAI number</Badge> : <DueBadge status={s.licence} />}
      </div>
      <p className="hy-set-reg-line">
        {s.fssai_licence_number ? `FSSAI ${s.fssai_licence_number}` : "No FSSAI licence number recorded"}
        {s.items_supplied ? ` · ${s.items_supplied}` : ""}
      </p>
      {s.contact_name || s.phone || s.email ? (
        <p className="hy-set-reg-line">{[s.contact_name, s.phone, s.email].filter(Boolean).join(" · ")}</p>
      ) : null}
      {canEdit && !editing ? (
        <Actions>
          <LinkButton onClick={() => setEditing(true)} label={`Edit ${s.name}`}>Edit</LinkButton>
        </Actions>
      ) : null}
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`supplier-${s.id}`}
            label={`Edit ${s.name}`}
            fields={fieldsOf(true)}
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

export default function SuppliersTab({ propertyId, canEdit, version, changed, openAdd }) {
  const q = useLoad(() => registersApi.list(propertyId, "suppliers"), [propertyId, version]);
  return (
    <Gate q={q}>
      {(data) => (
        <>
          <p className="hy-set-reg-intro">
            Your approved suppliers (FSSAI Form 1) with their FSSAI licence number and expiry. You are reminded 30 days before a licence expires.
          </p>
          <EntryList title="Approved suppliers" empty="No suppliers yet." count={data.suppliers.length}>
            {data.suppliers.map((s) => (
              <SupplierRow key={s.id} s={s} propertyId={propertyId} canEdit={canEdit} changed={changed} />
            ))}
          </EntryList>
          {canEdit ? (
            <AddPanel title="Add a supplier" open={openAdd}>
              <RegisterForm
                id="supplier-new"
                label="Add a supplier"
                fields={fieldsOf(false)}
                initial={initialOf()}
                submitLabel="Save supplier"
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
