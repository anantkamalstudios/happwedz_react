// Procurement and batch register: each receipt (supplier, item, batch,
// quantity, received and expiry dates, invoice photo, accepted or rejected with
// the reason) and its state In stock / Used up / Discarded. Expired batches are
// listed first to be discarded; an expired batch cannot be marked Used up.
// Trace-back search by supplier, item or batch, dates and state.
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, batchQuery, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, FileCell, ArchiveButton, numberOrNull, str, text, trimmed, today, day, errorText,
} from "./shared";

const UNITS = { kg: "kg", g: "g", l: "litres", ml: "ml", piece: "pieces", pack: "packs", box: "boxes", dozen: "dozen" };
const STATES = { in_stock: "In stock", used_up: "Used up", discarded: "Discarded" };
const STATE_TONE = { in_stock: "success", used_up: undefined, discarded: undefined };

const fieldsOf = (suppliers) => [
  {
    name: "supplier_id",
    label: "Supplier",
    kind: "select",
    options: [{ value: "", label: "Choose the supplier" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))],
  },
  { name: "item_name", label: "Item", kind: "text", maxLength: 120 },
  { name: "batch_code", label: "Batch / lot number", kind: "text", hint: "As printed on the pack, if it has one.", maxLength: 60 },
  { name: "quantity", label: "Quantity", kind: "number" },
  { name: "unit", label: "Unit", kind: "select", options: Object.entries(UNITS).map(([value, label]) => ({ value, label })) },
  { name: "received_on", label: "Received on", kind: "date" },
  { name: "expires_on", label: "Expiry / use-by date", kind: "date", hint: "Leave empty for loose fresh produce without a date." },
  {
    name: "accepted",
    label: "At receiving",
    kind: "select",
    options: [
      { value: "yes", label: "Accepted" },
      { value: "no", label: "Rejected" },
    ],
  },
  { name: "rejection_reason", label: "Reason for rejecting", kind: "text", maxLength: 500, show: (v) => v.accepted === "no" },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];

const initialOf = (b) => ({
  supplier_id: str(b?.supplier_id),
  item_name: str(b?.item_name),
  batch_code: str(b?.batch_code),
  quantity: b ? String(b.quantity) : "",
  unit: b?.unit ?? "kg",
  received_on: b?.received_on ?? today(),
  expires_on: str(b?.expires_on),
  accepted: b && !b.accepted ? "no" : "yes",
  rejection_reason: str(b?.rejection_reason),
  notes: str(b?.notes),
});

const bodyOf = (v) => ({
  supplier_id: typeof v.supplier_id === "string" ? v.supplier_id : "",
  item_name: trimmed(v.item_name),
  batch_code: text(v.batch_code),
  quantity: numberOrNull(v.quantity) ?? 0,
  unit: typeof v.unit === "string" ? v.unit : "kg",
  received_on: typeof v.received_on === "string" ? v.received_on : "",
  expires_on: text(v.expires_on),
  accepted: v.accepted !== "no",
  rejection_reason: v.accepted === "no" ? text(v.rejection_reason) : null,
  notes: text(v.notes),
});

const save = (propertyId, id, body) => registersApi.save(propertyId, "batches", "batches", id, body);

function BatchRow({ b, propertyId, canEdit, suppliers, changed, place }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const name = b.batch_code ? `${b.item_name} (${b.batch_code})` : b.item_name;
  const expired = b.expiry === "expired";
  const move = async (state) => {
    setBusy(true);
    setError(null);
    try {
      await registersApi.batchState(b.id, state);
      changed();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  const editSuppliers = suppliers.filter((s) => s.active || s.id === b.supplier_id);
  return (
    <Row>
      <div className="hy-set-reg-head">
        <span className="hy-set-reg-name">{name}</span>
        {b.accepted && b.state ? <Badge tone={STATE_TONE[b.state]}>{STATES[b.state]}</Badge> : <Badge tone="danger">Rejected</Badge>}
        {b.state === "in_stock" && expired ? <Badge tone="danger">Expired</Badge> : null}
        {b.state === "in_stock" && b.expiry === "expiring" ? <Badge tone="warning">Expires within 3 days</Badge> : null}
      </div>
      <p className="hy-set-reg-line">
        {`${b.supplier_name ?? "—"} · ${b.quantity} ${UNITS[b.unit] || b.unit} · received ${day(b.received_on)}`}
        {b.expires_on ? ` · expires ${day(b.expires_on)}` : ""}
      </p>
      {!b.supplier_licence_number ? <p className="hy-set-reg-line is-warn">This supplier has no FSSAI licence number recorded.</p> : null}
      {b.rejection_reason ? <p className="hy-set-reg-line">Rejected: {b.rejection_reason}</p> : null}
      {b.state_note ? <p className="hy-set-reg-line">{b.state_note}</p> : null}
      {b.state === "in_stock" && expired ? <p className="hy-set-reg-line is-bad">Expired: it cannot be marked Used up. Mark it Discarded.</p> : null}
      <Actions>
        <FileCell register="batches" id={b.id} hasFile={b.has_file} name={name} canEdit={canEdit} onChanged={changed} />
        {canEdit && b.accepted && b.state === "in_stock" ? (
          <LinkButton onClick={() => move("used_up")} disabled={busy || expired} label={`Mark ${name} as used up`}>Used up</LinkButton>
        ) : null}
        {canEdit && b.accepted && b.state === "in_stock" ? (
          <LinkButton onClick={() => move("discarded")} disabled={busy} label={`Mark ${name} as discarded`}>Discarded</LinkButton>
        ) : null}
        {canEdit && b.accepted && b.state !== "in_stock" ? (
          <LinkButton onClick={() => move("in_stock")} disabled={busy} label={`Mark ${name} as in stock`}>Back in stock</LinkButton>
        ) : null}
        {canEdit && !editing ? <LinkButton onClick={() => setEditing(true)} label={`Edit ${name}`}>Edit</LinkButton> : null}
        {canEdit ? <ArchiveButton register="batches" id={b.id} name={name} onChanged={changed} /> : null}
      </Actions>
      {error ? <div className="hy-alert">{errorText(error)}</div> : null}
      {editing ? (
        <InlineBox>
          <RegisterForm
            id={`batch-${place}-${b.id}`}
            label={`Edit ${name}`}
            fields={fieldsOf(editSuppliers)}
            initial={initialOf(b)}
            submitLabel="Save"
            resetAfter={false}
            save={async (v) => {
              await save(propertyId, b.id, bodyOf(v));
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

const EMPTY_SEARCH = { supplier_id: "", q: "", from: "", to: "", state: "" };

function SearchForm({ suppliers, onSearch }) {
  const [form, setForm] = useState(EMPTY_SEARCH);
  const [rangeError, setRangeError] = useState(null);
  const submit = (e) => {
    e.preventDefault();
    if (form.from && form.to && form.from > form.to) {
      setRangeError("The From date is after the To date.");
      return;
    }
    setRangeError(null);
    const s = {};
    Object.entries(form).forEach(([k, v]) => {
      if (v.trim()) s[k] = v.trim();
    });
    onSearch(s);
  };
  return (
    <form onSubmit={submit} noValidate aria-label="Trace a batch">
      <div className="hy-set-form2">
        <div className="hy-field">
          <label className="hy-label" htmlFor="batch-search-q">Item or batch number</label>
          <input id="batch-search-q" className="hy-input" maxLength={120} value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="batch-search-supplier">Supplier</label>
          <select id="batch-search-supplier" className="hy-select" value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}>
            <option value="">Any supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="batch-search-from">Received from</label>
          <input id="batch-search-from" type="date" className="hy-input" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="batch-search-to">Received until</label>
          <input id="batch-search-to" type="date" className="hy-input" value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          {rangeError ? <div className="hy-field-error">{rangeError}</div> : null}
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="batch-search-state">State</label>
          <select id="batch-search-state" className="hy-select" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
            <option value="">Any state</option>
            {Object.entries(STATES).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary">Search</button>
        <button
          type="button"
          className="hy-btn"
          onClick={() => {
            setForm(EMPTY_SEARCH);
            setRangeError(null);
            onSearch({});
          }}
        >
          Clear
        </button>
      </div>
    </form>
  );
}

export default function BatchesTab({ propertyId, canEdit, version, changed, openAdd }) {
  const [search, setSearch] = useState({});
  const query = batchQuery(search);
  const q = useLoad(() => registersApi.list(propertyId, "batches", query), [propertyId, version, query]);
  const sq = useLoad(() => registersApi.list(propertyId, "suppliers"), [propertyId, version]);
  const suppliers = sq.data?.suppliers ?? [];
  const active = suppliers.filter((s) => s.active);
  const filtered = Object.keys(search).length > 0;
  const rows = (list, place) =>
    list.map((b) => <BatchRow key={b.id} place={place} b={b} propertyId={propertyId} canEdit={canEdit} suppliers={suppliers} changed={changed} />);
  return (
    <Gate q={q}>
      {(data) => (
        <>
          <p className="hy-set-reg-intro">
            Every purchase as it arrives: supplier, item, batch, quantity, expiry and the invoice photo. Expired stock cannot be marked Used up: discard it.
          </p>
          {data.expired.length > 0 ? (
            <EntryList title="Expired: discard these" empty="" count={data.expired.length}>{rows(data.expired, "expired")}</EntryList>
          ) : null}
          {data.expiring.length > 0 ? (
            <EntryList title="Expiring within 3 days" empty="" count={data.expiring.length}>{rows(data.expiring, "expiring")}</EntryList>
          ) : null}
          {canEdit ? (
            <AddPanel title="Record a purchase" open={openAdd}>
              {active.length === 0 ? (
                <p className="hy-muted hy-small" style={{ margin: 0 }}>
                  {sq.loading && !sq.data ? "Loading suppliers…" : "Add the supplier first (Suppliers tab)."}
                </p>
              ) : (
                <RegisterForm
                  id="batch-new"
                  label="Record a purchase"
                  fields={fieldsOf(active)}
                  initial={initialOf()}
                  submitLabel="Save purchase"
                  withFile
                  save={async (v, file) => {
                    const row = await save(propertyId, null, bodyOf(v));
                    try {
                      if (file && row?.id) await registersApi.attach("batches", row.id, file);
                    } finally {
                      changed();
                    }
                  }}
                />
              )}
            </AddPanel>
          ) : null}
          <details className="hy-card hy-set-reg-panel" open={filtered || undefined}>
            <summary>Trace a batch</summary>
            <div style={{ marginTop: 12 }}>
              <SearchForm suppliers={suppliers} onSearch={setSearch} />
            </div>
          </details>
          <EntryList
            title={filtered ? "Search results" : "All purchases"}
            empty={filtered ? "No purchase matches." : "No purchases recorded yet."}
            count={data.batches.length}
          >
            {rows(data.batches, "all")}
          </EntryList>
          {data.truncated ? <p className="hy-muted hy-small">Showing the newest 500. Narrow the search to see older ones.</p> : null}
        </>
      )}
    </Gate>
  );
}
