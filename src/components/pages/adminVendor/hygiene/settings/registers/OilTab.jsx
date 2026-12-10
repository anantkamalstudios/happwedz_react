// Frying oil and RUCO: oil changes (fryer, date, litres discarded, reason, TPC
// before and of the fresh oil: above 25 % / above 15 % flagged), RUCO handovers
// to an authorised collector (name, registration, litres, receipt), oil
// purchases (brand, sealed pack, supplier, litres, invoice) and the monthly
// reconciliation. An oil change with no handover within 7 days is overdue.
import React, { useState } from "react";
import { useLoad } from "../common";
import {
  registersApi, Gate, EntryList, AddPanel, RegisterForm, Row, Actions, InlineBox, LinkButton,
  Badge, FileCell, ArchiveButton, numberOrNull, str, text, trimmed, today, day,
  TPC_REJECT_ABOVE, FRESH_TPC_MAX,
} from "./shared";

const HANDOVER_TONE = { handed_over: "success", late: "warning", pending: undefined, overdue: "danger" };
const handoverText = (h) => {
  const date = day(h.handed_on ?? h.due_on);
  return {
    handed_over: `Handed over ${date}`,
    late: `Handed over late, ${date}`,
    pending: `Handover due by ${date}`,
    overdue: `No handover (due ${date})`,
  }[h.state];
};

const CHANGE_FIELDS = [
  { name: "fryer", label: "Fryer", kind: "text", maxLength: 60 },
  { name: "changed_on", label: "Changed on", kind: "date" },
  { name: "litres_discarded", label: "Litres discarded", kind: "number" },
  { name: "reason", label: "Reason", kind: "text", maxLength: 300 },
  { name: "tpc_before", label: "TPC before the change (%)", kind: "number", hint: `Above ${TPC_REJECT_ABOVE}% the oil must not be used.` },
  { name: "tpc_fresh", label: "TPC of the fresh oil (%)", kind: "number", hint: `${FRESH_TPC_MAX}% or below.` },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];
const changeInitial = (x) => ({
  fryer: str(x?.fryer),
  changed_on: x?.changed_on ?? today(),
  litres_discarded: x ? String(x.litres_discarded) : "",
  reason: str(x?.reason),
  tpc_before: x?.tpc_before != null ? String(x.tpc_before) : "",
  tpc_fresh: x?.tpc_fresh != null ? String(x.tpc_fresh) : "",
  notes: str(x?.notes),
});
const changeBody = (v) => ({
  fryer: trimmed(v.fryer),
  changed_on: trimmed(v.changed_on),
  litres_discarded: numberOrNull(v.litres_discarded) ?? -1,
  reason: text(v.reason),
  tpc_before: numberOrNull(v.tpc_before),
  tpc_fresh: numberOrNull(v.tpc_fresh),
  notes: text(v.notes),
});

const HANDOVER_FIELDS = [
  { name: "handed_on", label: "Handed over on", kind: "date" },
  { name: "litres", label: "Litres handed over", kind: "number" },
  { name: "collector_name", label: "Authorised RUCO collector", kind: "text", maxLength: 120 },
  { name: "collector_registration", label: "Collector registration number", kind: "text", hint: "As on the collector's authorisation or receipt.", maxLength: 60 },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];
const handoverInitial = (x) => ({
  handed_on: x?.handed_on ?? today(),
  litres: x ? String(x.litres) : "",
  collector_name: str(x?.collector_name),
  collector_registration: str(x?.collector_registration),
  notes: str(x?.notes),
});
const handoverBody = (v) => ({
  handed_on: trimmed(v.handed_on),
  litres: numberOrNull(v.litres) ?? 0,
  collector_name: trimmed(v.collector_name),
  collector_registration: text(v.collector_registration),
  notes: text(v.notes),
});

const purchaseFields = (suppliers) => [
  { name: "purchased_on", label: "Bought on", kind: "date" },
  { name: "brand", label: "Brand", kind: "text", maxLength: 120 },
  { name: "litres", label: "Litres bought", kind: "number" },
  {
    name: "supplier_id",
    label: "Supplier",
    kind: "select",
    options: [{ value: "", label: "No supplier" }, ...suppliers.map((x) => ({ value: x.id, label: x.name }))],
  },
  { name: "sealed_pack", label: "Sealed pack", kind: "checkbox" },
  { name: "notes", label: "Notes", kind: "textarea", maxLength: 1000 },
];
const purchaseInitial = (x) => ({
  purchased_on: x?.purchased_on ?? today(),
  brand: str(x?.brand),
  litres: x ? String(x.litres) : "",
  supplier_id: str(x?.supplier_id),
  sealed_pack: x?.sealed_pack ?? true,
  notes: str(x?.notes),
});
const purchaseBody = (v) => ({
  purchased_on: trimmed(v.purchased_on),
  brand: trimmed(v.brand),
  litres: numberOrNull(v.litres) ?? 0,
  supplier_id: text(v.supplier_id),
  sealed_pack: v.sealed_pack === true,
  notes: text(v.notes),
});

/** One row with Edit (a form under it), the file and Archive. */
function EditableRow({ name, children, form, file, archive, canEdit }) {
  const [editing, setEditing] = useState(false);
  return (
    <Row>
      {children}
      <Actions>
        {file}
        {canEdit && !editing ? <LinkButton onClick={() => setEditing(true)} label={`Edit ${name}`}>Edit</LinkButton> : null}
        {canEdit ? archive : null}
      </Actions>
      {editing ? <InlineBox>{form(() => setEditing(false))}</InlineBox> : null}
    </Row>
  );
}

const monthName = (m) => {
  const d = new Date(`${m}-15T12:00:00`);
  return Number.isNaN(d.getTime()) ? m : d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

export default function OilTab({ propertyId, canEdit, version, changed, openAdd }) {
  const q = useLoad(() => registersApi.list(propertyId, "oil"), [propertyId, version]);
  const sq = useLoad(() => registersApi.list(propertyId, "suppliers"), [propertyId, version]);
  const suppliers = (sq.data?.suppliers ?? []).filter((x) => x.active);
  const saveTo = (collection) => (id, body) => registersApi.save(propertyId, collection, collection, id, body);
  const saveChange = saveTo("oil-changes");
  const saveHandover = saveTo("ruco-handovers");
  const savePurchase = saveTo("oil-purchases");
  const withFile = (saver, register) => async (body, file) => {
    const row = await saver(null, body);
    try {
      if (file && row?.id) await registersApi.attach(register, row.id, file);
    } finally {
      changed();
    }
  };
  return (
    <Gate q={q}>
      {(data) => {
        const changes = data.changes.filter((x) => x.archived_at === null);
        const handovers = data.handovers.filter((x) => x.archived_at === null);
        const purchases = data.purchases.filter((x) => x.archived_at === null);
        const overdue = changes.filter((x) => x.handover?.state === "overdue");
        return (
          <>
            <p className="hy-set-reg-intro">
              Frying oil per fryer: change it above {TPC_REJECT_ABOVE}% TPC (fresh oil {FRESH_TPC_MAX}% or below), hand used oil only to an authorised RUCO collector within 7 days and keep the receipt.
            </p>
            {overdue.length > 0 ? (
              <div className="hy-alert">
                {overdue.length === 1 ? "1 oil change has" : `${overdue.length} oil changes have`} no RUCO handover within 7 days.
              </div>
            ) : null}

            <EntryList title="Oil changes" empty="No oil changes recorded yet." count={changes.length}>
              {changes.map((x) => {
                const name = `${x.fryer} · ${day(x.changed_on)}`;
                return (
                  <EditableRow
                    key={x.id}
                    name={name}
                    canEdit={canEdit}
                    archive={<ArchiveButton register="oil-changes" id={x.id} name={name} onChanged={changed} />}
                    form={(close) => (
                      <RegisterForm
                        id={`oil-change-${x.id}`}
                        label={`Edit ${name}`}
                        fields={CHANGE_FIELDS}
                        initial={changeInitial(x)}
                        submitLabel="Save"
                        resetAfter={false}
                        save={async (v) => {
                          await saveChange(x.id, changeBody(v));
                          changed();
                        }}
                        onDone={close}
                        onCancel={close}
                      />
                    )}
                  >
                    <div className="hy-set-reg-head">
                      <span className="hy-set-reg-name">{name}</span>
                      {x.handover ? <Badge tone={HANDOVER_TONE[x.handover.state]}>{handoverText(x.handover)}</Badge> : null}
                      {x.tpc_over_limit ? <Badge tone="danger">TPC above {TPC_REJECT_ABOVE}%</Badge> : null}
                      {x.fresh_over_limit ? <Badge tone="warning">Fresh oil above {FRESH_TPC_MAX}%</Badge> : null}
                    </div>
                    <p className="hy-set-reg-line">
                      {`${x.litres_discarded} L discarded · TPC ${x.tpc_before ?? "—"}% before · fresh ${x.tpc_fresh ?? "—"}%`}
                      {x.reason ? ` · ${x.reason}` : ""}
                    </p>
                  </EditableRow>
                );
              })}
            </EntryList>
            {canEdit ? (
              <AddPanel title="Record an oil change" open={openAdd}>
                <RegisterForm
                  id="oil-change-new"
                  label="Record an oil change"
                  fields={CHANGE_FIELDS}
                  initial={changeInitial()}
                  submitLabel="Save oil change"
                  save={async (v) => {
                    await saveChange(null, changeBody(v));
                    changed();
                  }}
                />
              </AddPanel>
            ) : null}

            <EntryList title="RUCO handovers" empty="No handovers recorded yet." count={handovers.length}>
              {handovers.map((x) => {
                const name = `${x.collector_name} · ${day(x.handed_on)}`;
                return (
                  <EditableRow
                    key={x.id}
                    name={name}
                    canEdit={canEdit}
                    file={<FileCell register="ruco-handovers" id={x.id} hasFile={x.has_file} name={name} canEdit={canEdit} onChanged={changed} />}
                    archive={<ArchiveButton register="ruco-handovers" id={x.id} name={name} onChanged={changed} />}
                    form={(close) => (
                      <RegisterForm
                        id={`ruco-${x.id}`}
                        label={`Edit ${name}`}
                        fields={HANDOVER_FIELDS}
                        initial={handoverInitial(x)}
                        submitLabel="Save"
                        resetAfter={false}
                        save={async (v) => {
                          await saveHandover(x.id, handoverBody(v));
                          changed();
                        }}
                        onDone={close}
                        onCancel={close}
                      />
                    )}
                  >
                    <span className="hy-set-reg-name">{name}</span>
                    <p className="hy-set-reg-line">
                      {x.litres} L
                      {x.collector_registration ? ` · Reg. ${x.collector_registration}` : ""}
                      {x.has_file ? "" : " · no receipt attached"}
                    </p>
                  </EditableRow>
                );
              })}
            </EntryList>
            {canEdit ? (
              <AddPanel title="Record a RUCO handover">
                <RegisterForm
                  id="ruco-new"
                  label="Record a RUCO handover"
                  fields={HANDOVER_FIELDS}
                  initial={handoverInitial()}
                  submitLabel="Save handover"
                  withFile
                  save={(v, file) => withFile(saveHandover, "ruco-handovers")(handoverBody(v), file)}
                />
              </AddPanel>
            ) : null}

            <EntryList title="Oil purchases" empty="No oil purchases recorded yet." count={purchases.length}>
              {purchases.map((x) => {
                const name = `${x.brand} · ${day(x.purchased_on)}`;
                const fields = purchaseFields(
                  (sq.data?.suppliers ?? []).filter((s) => s.active || s.id === x.supplier_id)
                );
                return (
                  <EditableRow
                    key={x.id}
                    name={name}
                    canEdit={canEdit}
                    file={<FileCell register="oil-purchases" id={x.id} hasFile={x.has_file} name={name} canEdit={canEdit} onChanged={changed} />}
                    archive={<ArchiveButton register="oil-purchases" id={x.id} name={name} onChanged={changed} />}
                    form={(close) => (
                      <RegisterForm
                        id={`oil-purchase-${x.id}`}
                        label={`Edit ${name}`}
                        fields={fields}
                        initial={purchaseInitial(x)}
                        submitLabel="Save"
                        resetAfter={false}
                        save={async (v) => {
                          await savePurchase(x.id, purchaseBody(v));
                          changed();
                        }}
                        onDone={close}
                        onCancel={close}
                      />
                    )}
                  >
                    <div className="hy-set-reg-head">
                      <span className="hy-set-reg-name">{name}</span>
                      <Badge tone={x.sealed_pack ? "success" : "warning"}>{x.sealed_pack ? "Sealed pack" : "Not sealed"}</Badge>
                    </div>
                    <p className="hy-set-reg-line">
                      {x.litres} L{x.supplier_name ? ` · ${x.supplier_name}` : ""}
                    </p>
                  </EditableRow>
                );
              })}
            </EntryList>
            {canEdit ? (
              <AddPanel title="Record an oil purchase">
                <RegisterForm
                  id="oil-purchase-new"
                  label="Record an oil purchase"
                  fields={purchaseFields(suppliers)}
                  initial={purchaseInitial()}
                  submitLabel="Save purchase"
                  withFile
                  save={(v, file) => withFile(savePurchase, "oil-purchases")(purchaseBody(v), file)}
                />
              </AddPanel>
            ) : null}

            <section className="hy-card" aria-label="Monthly reconciliation (litres)">
              <h3 className="hy-set-h3">Monthly reconciliation (litres)</h3>
              {data.reconciliation.length === 0 ? (
                <p className="hy-muted hy-small" style={{ margin: 0 }}>Nothing to reconcile yet.</p>
              ) : (
                <div className="hy-set-table-wrap">
                  <table className="hy-set-table hy-set-reg-table">
                    <thead>
                      <tr>
                        <th scope="col">Month</th>
                        <th scope="col" className="is-num">Bought</th>
                        <th scope="col" className="is-num">Discarded</th>
                        <th scope="col" className="is-num">Handed over</th>
                        <th scope="col" className="is-num">Not handed over</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.reconciliation.slice(0, 12).map((m) => (
                        <tr key={m.month}>
                          <th scope="row">{monthName(m.month)}</th>
                          <td className="is-num">{m.bought}</td>
                          <td className="is-num">{m.discarded}</td>
                          <td className="is-num">{m.handed_over}</td>
                          <td className={`is-num${m.not_handed_over > 0 ? " is-bad" : ""}`}>{m.not_handed_over}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        );
      }}
    </Gate>
  );
}
