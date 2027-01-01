// Caterers and decorators on the venue's panel: any number, each with any number of managers, and the record of each.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Empty, Field, Sheet } from "../settings/common";
import { LanguageSelect } from "./cleaningForms";
import useSave from "./useSave";
import { COMPANY_TYPES, LANGUAGES, rupees } from "./cleaningUtil";

function CompanyForm({ company, propertyId, setOverview, onClose }) {
  const [save, busy, fields, message] = useSave(setOverview, ["name"]);
  const [name, setName] = useState(company?.name || "");
  const [type, setType] = useState(company?.type || "caterer");
  const submit = async (e) => {
    e.preventDefault();
    const body = { name: name.trim(), type, active: company?.active ?? true };
    const ok = await save(() =>
      company ? hygieneApi.put(`cleaning/companies/${company.id}`, body) : hygieneApi.post(`cleaning/properties/${propertyId}/companies`, body)
    );
    if (ok) onClose();
  };
  return (
    <Sheet title={company ? "Edit company" : "Add a caterer or decorator"} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{message}</Alert>
        <Field label="Company name" error={fields.name} htmlFor="hy-clean-cname">
          <input id="hy-clean-cname" className="hy-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="What do they do?" htmlFor="hy-clean-ctype">
          <select id="hy-clean-ctype" className="hy-select" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(COMPANY_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !name.trim()}>Save</button>
      </form>
    </Sheet>
  );
}

function ManagerForm({ company, manager, setOverview, onClose }) {
  const [save, busy, fields, message] = useSave(setOverview, ["name", "phone"]);
  const [name, setName] = useState(manager?.name || "");
  const [phone, setPhone] = useState(manager?.phone || "");
  const [language, setLanguage] = useState(manager?.language || "en");
  const submit = async (e) => {
    e.preventDefault();
    const body = { name: name.trim(), phone: phone.trim(), language, active: manager?.active ?? true };
    const ok = await save(() =>
      manager ? hygieneApi.put(`cleaning/managers/${manager.id}`, body) : hygieneApi.post(`cleaning/companies/${company.id}/managers`, body)
    );
    if (ok) onClose();
  };
  return (
    <Sheet title={manager ? `Edit ${manager.name}` : `Add a manager of ${company.name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <Alert>{message}</Alert>
        <Field label="Manager's name" error={fields.name} htmlFor="hy-clean-mname">
          <input id="hy-clean-mname" className="hy-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="WhatsApp number" error={fields.phone} hint="The photo link goes to this number." htmlFor="hy-clean-mphone">
          <input id="hy-clean-mphone" className="hy-input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" />
        </Field>
        <Field label="Language of the messages" htmlFor="hy-clean-mlang">
          <LanguageSelect id="hy-clean-mlang" value={language} onChange={setLanguage} />
        </Field>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !name.trim() || !phone.trim()}>Save</button>
      </form>
    </Sheet>
  );
}

function CompanyCard({ company, setOverview, open }) {
  const [save, busy, , message] = useSave(setOverview);
  const r = company.record;
  const stop = (c) => save(() => hygieneApi.put(`cleaning/companies/${c.id}`, { name: c.name, type: c.type, active: !c.active }));
  const stopManager = (m) =>
    save(() => hygieneApi.put(`cleaning/managers/${m.id}`, { name: m.name, phone: m.phone, language: m.language, active: !m.active }));
  return (
    <section className={`hy-card ${company.active ? "" : "hy-clean-off"}`}>
      <div className="hy-clean-area-head">
        <div>
          <h3 className="hy-set-item-title">{company.name}</h3>
          <div className="hy-set-item-meta">{COMPANY_TYPES[company.type]}{company.active ? "" : " · Not in use"}</div>
        </div>
        <div className="hy-set-inline">
          <button type="button" className="hy-btn hy-btn-sm" onClick={() => open({ company, kind: "company" })}>Edit</button>
          <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => stop(company)}>{company.active ? "Stop using" : "Use again"}</button>
        </div>
      </div>
      <p className="hy-small" style={{ margin: "8px 0" }}>
        {r.events} {r.events === 1 ? "event" : "events"} · {r.late_cleanings} late · {r.fines} {r.fines === 1 ? "fine" : "fines"}
        {r.unpaid_rupees ? ` · ${rupees(r.unpaid_rupees)} not paid` : ""}
        {r.paid_rupees ? ` · ${rupees(r.paid_rupees)} paid` : ""}
      </p>
      <Alert>{message}</Alert>
      {company.managers.map((m) => (
        <div key={m.id} className={`hy-set-item ${m.active ? "" : "hy-clean-off"}`}>
          <div className="hy-set-item-main">
            <div className="hy-set-item-title">{m.name}</div>
            <div className="hy-set-item-meta">{m.phone} · {LANGUAGES[m.language]}{m.active ? "" : " · Not in use"}</div>
            {m.opted_out ? <div className="hy-clean-warn">Sent STOP, so WhatsApp messages do not reach them.</div> : null}
          </div>
          <div className="hy-set-item-side">
            <button type="button" className="hy-btn hy-btn-sm" onClick={() => open({ company, manager: m, kind: "manager" })}>Edit</button>
            <button type="button" className="hy-btn hy-btn-sm" disabled={busy} onClick={() => stopManager(m)}>{m.active ? "Stop using" : "Use again"}</button>
          </div>
        </div>
      ))}
      <button type="button" className="hy-link" onClick={() => open({ company, kind: "manager" })}>+ Add a manager</button>
    </section>
  );
}

export default function CompaniesTab({ overview, setOverview }) {
  const [form, setForm] = useState(null);
  const close = () => setForm(null);
  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <button type="button" className="hy-btn hy-btn-primary" onClick={() => setForm({ kind: "company" })}>Add a caterer or decorator</button>
      </div>
      {overview.companies.length ? (
        <div className="hy-clean-grid">
          {overview.companies.map((c) => <CompanyCard key={c.id} company={c} setOverview={setOverview} open={setForm} />)}
        </div>
      ) : (
        <Empty title="No caterers or decorators yet">They do not need an account. Their managers get a photo link on WhatsApp.</Empty>
      )}
      {form?.kind === "company" ? <CompanyForm company={form.company} propertyId={overview.property.id} setOverview={setOverview} onClose={close} /> : null}
      {form?.kind === "manager" ? <ManagerForm company={form.company} manager={form.manager} setOverview={setOverview} onClose={close} /> : null}
    </>
  );
}
