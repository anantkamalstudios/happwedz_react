// Parts of a person's "Other Details" in HygieneTrack: Food safety (fssai/employees/:id/certificates, food-handler switch,
// medical / FoSTaC certificates: upload, renew, archive) and the Kitchen tablet PIN (kitchen/employees/:id/pin).
// Plus the job title picker (employee-roles: list and "+ Add new role").
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { dateText, enc, errText, fieldErrors, useAction, useLoad } from "../sops/sopShared";
import { Alert, Badge, Btn, Field, Select, TextInput } from "../sops/sopUi";

// ----- Job title -------------------------------------------------------------------------------------------------------

export function JobTitleSelect({ value, onChange, error }) {
  const titles = useLoad(() => hygieneApi.get("employee-roles"), "roles");
  const [adding, setAdding] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState(null);
  const create = useAction((name) => hygieneApi.post("employee-roles", { name }));
  const roles = titles.data?.roles || [];

  const add = async () => {
    const name = typed.trim();
    if (!name) return setProblem("Type the new job title first.");
    if (name.length > 50) return setProblem("Use at most 50 characters.");
    setProblem(null);
    const r = await create.run(name);
    if (r.ok) {
      titles.reload();
      onChange(r.data.id);
      setAdding(false);
      setTyped("");
    }
    return undefined;
  };

  return (
    <Field
      label="Job Title"
      hint="A label for WhatsApp staff, such as Supervisor. It gives no web access."
      error={problem || (create.error ? fieldErrors(create.error).name || errText(create.error) : error)}
    >
      <div className="hy-sop-inline" style={{ flexWrap: "nowrap" }}>
        <select className="hy-select" aria-label="Job Title" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">{titles.loading && !titles.data ? "Loading…" : "No Job Title"}</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        {!adding ? (
          <Btn small onClick={() => setAdding(true)} style={{ flex: "0 0 auto" }}>
            + Add new role
          </Btn>
        ) : null}
      </div>
      {adding ? (
        <div className="hy-sop-inline" style={{ marginTop: 8, flexWrap: "nowrap" }}>
          <input
            className="hy-input"
            aria-label="New job title"
            placeholder="New job title"
            maxLength={60}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
          <Btn small variant="primary" busy={create.busy} onClick={add}>
            Add
          </Btn>
          <Btn
            small
            onClick={() => {
              setAdding(false);
              setTyped("");
              setProblem(null);
            }}
          >
            Cancel
          </Btn>
        </div>
      ) : null}
    </Field>
  );
}

// ----- Food safety -----------------------------------------------------------------------------------------------------

const KIND_LABELS = { medical_certificate: "Medical Fitness Certificate", fostac_certificate: "FoSTaC Certificate" };
const PERSON_KINDS = ["medical_certificate", "fostac_certificate"];
const STATE = { valid: ["green", "Valid"], due_soon: ["amber", "Due Soon"], overdue: ["red", "Overdue"] };
const MAX_BYTES = 10 * 1024 * 1024;

function dueText(doc) {
  const { state, due_on: dueOn, perpetual } = doc.status;
  if (perpetual) return "Perpetual (issued on or after 1 April 2026)";
  if (dueOn == null) return "No Expiry Date";
  return state === "overdue" ? `Overdue Since ${dateText(dueOn)}` : `Valid Until ${dateText(dueOn)}`;
}

function UploadForm({ employeeId, replaces, onDone }) {
  const [kind, setKind] = useState(replaces?.kind || PERSON_KINDS[0]);
  const [number, setNumber] = useState(replaces?.number || "");
  const [issuedOn, setIssuedOn] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [problem, setProblem] = useState(null);
  const upload = useAction(async () => {
    const q = new URLSearchParams();
    q.set("kind", kind);
    q.set("employee_id", employeeId);
    if (number.trim()) q.set("number", number.trim());
    if (issuedOn) q.set("issued_on", issuedOn);
    if (expiresOn) q.set("expires_on", expiresOn);
    if (replaces) q.set("replaces_id", replaces.id);
    if (file.name) q.set("name", file.name.slice(0, 200));
    return hygieneApi.upload(`fssai/documents?${q.toString()}`, file);
  });
  const server = fieldErrors(upload.error);

  const submit = async (e) => {
    e.preventDefault();
    setProblem(null);
    upload.reset();
    if (!file) return setProblem("Choose a file.");
    if (file.size > MAX_BYTES) return setProblem("The file is larger than 10 MB.");
    const r = await upload.run();
    if (r.ok) {
      setFile(null);
      setFileKey((k) => k + 1);
      setNumber("");
      setIssuedOn("");
      setExpiresOn("");
      onDone();
    }
    return undefined;
  };

  return (
    <form onSubmit={submit} noValidate>
      {!replaces ? (
        <Select label="Document" value={kind} onChange={(e) => setKind(e.target.value)}>
          {PERSON_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </Select>
      ) : null}
      <div className="hy-sop-two">
        <TextInput label="Number" value={number} maxLength={60} error={server.number} onChange={(e) => setNumber(e.target.value)} />
        <TextInput type="date" label="Issued On" value={issuedOn} error={server.issued_on} onChange={(e) => setIssuedOn(e.target.value)} />
        <TextInput type="date" label="Valid Until" value={expiresOn} error={server.expires_on} onChange={(e) => setExpiresOn(e.target.value)} />
      </div>
      <Field label="File" hint="PDF, JPEG, PNG or WebP, up to 10 MB." error={problem || server.file}>
        <input
          key={fileKey}
          type="file"
          className="hy-input"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => {
            setProblem(null);
            upload.reset();
            setFile(e.target.files?.[0] || null);
          }}
        />
      </Field>
      {upload.error && Object.keys(server).length === 0 ? <Alert>{errText(upload.error)}</Alert> : null}
      <Btn variant="primary" type="submit" busy={upload.busy}>
        {replaces ? "Upload The Renewal" : "Upload"}
      </Btn>
    </form>
  );
}

function DocumentRow({ doc, onChanged }) {
  const [renewing, setRenewing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const archive = useAction(() => hygieneApi.post(`fssai/documents/${enc(doc.id)}/archive`));
  const view = useAction(async () => {
    const url = await hygieneApi.blobUrl(`fssai/documents/${enc(doc.id)}/file`);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  const [tone, word] = STATE[doc.status.state] || ["", doc.status.state];
  return (
    <li style={{ display: "block" }}>
      <p className="hy-sop-inline" style={{ fontWeight: 600 }}>
        {KIND_LABELS[doc.kind] || doc.kind} <Badge tone={tone}>{word}</Badge>
      </p>
      <p className="hy-muted hy-small">
        {dueText(doc)}
        {doc.number ? ` · No. ${doc.number}` : ""}
      </p>
      <div className="hy-sop-inline">
        <Btn small variant="ghost" busy={view.busy} onClick={() => view.run()}>
          View File
        </Btn>
        <Btn small variant="ghost" onClick={() => setRenewing((v) => !v)}>
          Renew
        </Btn>
        <Btn small variant="ghost" onClick={() => setConfirm(true)}>
          Archive
        </Btn>
      </div>
      {view.error ? <Alert>{errText(view.error)}</Alert> : null}
      {archive.error ? <Alert>{errText(archive.error)}</Alert> : null}
      {confirm ? (
        <div className="hy-sop-confirm">
          <p>Archive {KIND_LABELS[doc.kind]}? It stays in the history but no longer counts as current.</p>
          <div className="hy-sop-inline">
            <Btn
              variant="danger"
              small
              busy={archive.busy}
              onClick={async () => {
                const r = await archive.run();
                if (r.ok) {
                  setConfirm(false);
                  onChanged();
                }
              }}
            >
              Archive
            </Btn>
            <Btn small onClick={() => setConfirm(false)}>
              Cancel
            </Btn>
          </div>
        </div>
      ) : null}
      {renewing ? (
        <div className="hy-sop-box" style={{ marginTop: 8 }}>
          <UploadForm
            employeeId={doc.employee_id}
            replaces={doc}
            onDone={() => {
              setRenewing(false);
              onChanged();
            }}
          />
        </div>
      ) : null}
    </li>
  );
}

export function FoodSafetySection({ employeeId }) {
  const query = useLoad(() => hygieneApi.get(`fssai/employees/${enc(employeeId)}/certificates`), employeeId);
  const setHandler = useAction((on) => hygieneApi.put(`fssai/employees/${enc(employeeId)}/food-handler`, { food_handler: on }));
  if (!query.data?.food_business) return null;
  const data = query.data;
  const current = data.documents.filter((d) => d.current);
  return (
    <section className="hy-ppl-section">
      <h3 className="hy-sop-h3">Food Safety</h3>
      <label className="hy-sop-check">
        <input
          type="checkbox"
          checked={data.food_handler}
          disabled={setHandler.busy}
          onChange={async (e) => {
            const r = await setHandler.run(e.target.checked);
            if (r.ok) query.setData(r.data);
          }}
        />
        <span>
          <span style={{ fontWeight: 600 }}>Handles Food</span>
          <span className="hy-muted" style={{ display: "block", fontSize: 12 }}>
            A food handler gets food-handling checklists only with a current medical certificate.
          </span>
        </span>
      </label>
      {setHandler.error ? <Alert>{errText(setHandler.error)}</Alert> : null}
      {data.food_handler ? (
        <Alert tone={data.cleared ? "success" : "error"}>
          {data.cleared ? "Cleared for food handling." : "Not cleared for food handling: upload a current medical certificate."}
        </Alert>
      ) : null}
      {current.length > 0 ? (
        <ul className="hy-sop-list" aria-label="Certificates">
          {current.map((d) => (
            <DocumentRow key={d.id} doc={d} onChanged={query.reload} />
          ))}
        </ul>
      ) : null}
      <div className="hy-sop-box">
        <p className="hy-sop-h3">Add A Certificate</p>
        <UploadForm employeeId={employeeId} onDone={query.reload} />
      </div>
    </section>
  );
}

// ----- Kitchen tablet PIN ----------------------------------------------------------------------------------------------

export function TabletSection({ employee }) {
  const [pin, setPin] = useState("");
  const [problem, setProblem] = useState(null);
  const [notice, setNotice] = useState(null);
  const [state, setState] = useState({ has_pin: employee.has_pin || false, pin_set_at: employee.pin_set_at || null });
  const save = useAction((value) => hygieneApi.put(`kitchen/employees/${enc(employee.id)}/pin`, { pin: value }));
  const remove = useAction(() => hygieneApi.del(`kitchen/employees/${enc(employee.id)}/pin`));
  const server = fieldErrors(save.error).pin;

  const submit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (!/^\d{4,6}$/.test(pin)) {
      setProblem("Enter 4 to 6 digits.");
      return;
    }
    setProblem(null);
    const r = await save.run(pin);
    if (r.ok) {
      setState(r.data);
      setPin("");
      setNotice("saved");
    }
  };

  return (
    <section className="hy-ppl-section">
      <h3 className="hy-sop-h3">Kitchen Tablet</h3>
      {employee.channel !== "tablet" ? (
        <p className="hy-muted hy-small">This person gets checklists on WhatsApp. A PIN also lets them use a kitchen tablet.</p>
      ) : null}
      <p className="hy-small">
        {state.has_pin && state.pin_set_at
          ? `PIN set on ${dateText(state.pin_set_at)}.`
          : "No PIN yet: this person cannot sign in on a kitchen tablet."}
      </p>
      <p className="hy-muted hy-small">
        {employee.tablet_consent_at
          ? `Agreed to the tablet consent on ${dateText(employee.tablet_consent_at)}.`
          : "Has not agreed to the tablet consent yet (asked at their first sign-in)."}
      </p>
      {notice === "saved" ? (
        <Alert tone="success">PIN saved. It is not shown again; a wrong-PIN lock on any tablet is cleared.</Alert>
      ) : null}
      {notice === "removed" ? <Alert tone="success">PIN removed. This person can no longer sign in on a kitchen tablet.</Alert> : null}
      {save.error && !server ? <Alert>{errText(save.error)}</Alert> : null}
      {remove.error ? <Alert>{errText(remove.error)}</Alert> : null}
      <form onSubmit={submit} noValidate>
        <TextInput
          label="New PIN"
          hint="4 to 6 digits. Tell the person in private: it is never shown again."
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          maxLength={6}
          value={pin}
          error={problem || server}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
        />
        <div className="hy-sop-inline">
          <Btn variant="primary" type="submit" busy={save.busy}>
            {state.has_pin ? "Reset PIN" : "Set PIN"}
          </Btn>
          {state.has_pin ? (
            <Btn
              busy={remove.busy}
              onClick={async () => {
                setNotice(null);
                const r = await remove.run();
                if (r.ok) {
                  setState(r.data || { has_pin: false, pin_set_at: null });
                  setNotice("removed");
                }
              }}
            >
              Remove PIN
            </Btn>
          ) : null}
        </div>
      </form>
    </section>
  );
}
