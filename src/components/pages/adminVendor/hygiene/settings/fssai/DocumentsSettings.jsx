// Hygiene → Settings → Licence & documents (HygieneTrack's FSSAI licence and
// document vault). Per venue: the licence profile (type, status, turnover
// band), the licence as verified with FSSAI, and the dated documents with their
// state (Valid / Due soon / Overdue): upload, renew (a new version; the old one
// is kept) and archive. URL params: property (venue id), kind (open the upload
// form with this document kind chosen).
import React, { useEffect, useRef, useState } from "react";
import {
  hygieneApi,
  useLoad,
  useProperties,
  Loading,
  ErrorBox,
  Empty,
  PageHead,
  Field,
  Success,
  Alert,
  Note,
  errorText,
  formError,
  fieldErrors,
  qs,
  confirmAction,
} from "../common";
import { ViewFileButton, InputField } from "./fssaiShared";
import {
  DOCUMENT_FILE_TYPES,
  DOCUMENT_MAX_BYTES,
  KIND_LABELS,
  PROPERTY_KINDS,
  STATE_BADGE,
  STATE_LABEL,
  day,
  dueText,
} from "./fssaiUtils";
import "./fssai.css";

const LICENCE_TYPES = { registration: "Registration", state: "State licence", central: "Central licence" };
const LICENCE_STATUSES = { active: "Active", suspended: "Suspended", cancelled: "Cancelled" };
const TURNOVER_BANDS = {
  up_to_1_5_crore: "Up to Rs 1.5 crore (Registration)",
  up_to_50_crore: "Up to Rs 50 crore (State licence)",
  above_50_crore: "Above Rs 50 crore (Central licence)",
};

const docFilePath = (id) => `fssai/documents/${encodeURIComponent(id)}/file`;

function LicenceForm({ data, onSaved }) {
  const [form, setForm] = useState({
    licence_type: data.property.licence_type,
    licence_status: data.property.licence_status,
    turnover_band: data.property.turnover_band,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaved(false);
    setError(null);
    setBusy(true);
    try {
      const next = await hygieneApi.put(`fssai/properties/${encodeURIComponent(data.property.id)}/licence`, form);
      setSaved(true);
      onSaved(next);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="hy-card" onSubmit={submit} noValidate>
      <h3 className="hy-set-h3">FSSAI licence</h3>
      <div className="hy-set-fs-grid3">
        <Field label="Licence type" htmlFor="licence-type">
          <select
            id="licence-type"
            className="hy-select"
            value={form.licence_type || ""}
            onChange={(e) => setForm({ ...form, licence_type: e.target.value || null })}
          >
            <option value="">Not set</option>
            {Object.entries(LICENCE_TYPES).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </Field>
        <Field label="Licence status" htmlFor="licence-status">
          <select
            id="licence-status"
            className="hy-select"
            value={form.licence_status}
            onChange={(e) => setForm({ ...form, licence_status: e.target.value })}
          >
            {Object.entries(LICENCE_STATUSES).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </Field>
        <Field label="Turnover band" hint="From 1 April 2026." htmlFor="turnover-band">
          <select
            id="turnover-band"
            className="hy-select"
            value={form.turnover_band || ""}
            onChange={(e) => setForm({ ...form, turnover_band: e.target.value || null })}
          >
            <option value="">Not set</option>
            {Object.entries(TURNOVER_BANDS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </Field>
      </div>
      {form.licence_status !== "active" ? (
        <Alert>A suspended or cancelled licence shows as overdue until it is active again.</Alert>
      ) : null}
      {error ? <Alert>{errorText(error)}</Alert> : null}
      {saved && !busy ? <Success>Saved.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

/** Upload a document, or a renewal of `replaces`. */
function UploadForm({ kinds, propertyId, replaces, onDone, initialKind, submitLabel, initialNumber, initialIssuedOn, initialExpiresOn }) {
  const [kind, setKind] = useState(
    replaces?.kind || (initialKind && kinds.includes(initialKind) ? initialKind : kinds[0]) || "other"
  );
  const [number, setNumber] = useState(replaces?.number || initialNumber || "");
  const [issuedOn, setIssuedOn] = useState(initialIssuedOn ? String(initialIssuedOn).slice(0, 10) : "");
  const [expiresOn, setExpiresOn] = useState(initialExpiresOn ? String(initialExpiresOn).slice(0, 10) : "");
  const [file, setFile] = useState(null);
  const [problem, setProblem] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const idBase = `upload-${replaces?.id || propertyId || "doc"}`;
  const server = fieldErrors(error);
  const formLine = formError(error, ["number", "issued_on", "expires_on", "file"]);

  const submit = async (e) => {
    e.preventDefault();
    setProblem(null);
    setError(null);
    setDone(false);
    if (!file) return setProblem("Choose a file.");
    if (file.size > DOCUMENT_MAX_BYTES) return setProblem("The file is larger than 10 MB.");
    const query = qs({
      kind,
      property_id: propertyId,
      number: number.trim(),
      issued_on: issuedOn,
      expires_on: expiresOn,
      replaces_id: replaces?.id,
      name: file.name ? file.name.slice(0, 200) : "",
    });
    setBusy(true);
    try {
      const doc = await hygieneApi.upload(`fssai/documents${query}`, file);
      setFile(null);
      setNumber("");
      setIssuedOn("");
      setExpiresOn("");
      setInputKey((k) => k + 1);
      setDone(true);
      onDone?.(doc);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      {!replaces && kinds.length > 1 ? (
        <Field label="Document" htmlFor={`${idBase}-kind`}>
          <select id={`${idBase}-kind`} className="hy-select" value={kind} onChange={(e) => setKind(e.target.value)}>
            {kinds.map((k) => (
              <option key={k} value={k}>{KIND_LABELS[k]}</option>
            ))}
          </select>
        </Field>
      ) : null}
      <div className="hy-set-fs-grid3">
        <InputField
          id={`${idBase}-number`}
          label="Number"
          value={number}
          maxLength={60}
          error={server.number}
          onChange={(e) => setNumber(e.target.value)}
        />
        <InputField
          id={`${idBase}-issued`}
          type="date"
          label={kind === "water_test_report" ? "Report date" : "Issued on"}
          value={issuedOn}
          error={server.issued_on}
          onChange={(e) => setIssuedOn(e.target.value)}
        />
        <InputField
          id={`${idBase}-expires`}
          type="date"
          label="Valid until"
          hint={kind === "fssai_licence" ? "Leave empty for a licence issued on or after 1 April 2026 (no expiry)." : undefined}
          value={expiresOn}
          error={server.expires_on}
          onChange={(e) => setExpiresOn(e.target.value)}
        />
      </div>
      <Field label="File" hint="PDF, JPEG, PNG or WebP, up to 10 MB." error={problem || server.file} htmlFor={`${idBase}-file`}>
        <div className="hy-set-fs-file">
          <input
            key={inputKey}
            id={`${idBase}-file`}
            type="file"
            accept={DOCUMENT_FILE_TYPES}
            onChange={(e) => {
              setProblem(null);
              setError(null);
              setDone(false);
              setFile(e.target.files?.[0] || null);
            }}
          />
        </div>
      </Field>
      {formLine ? <Alert>{formLine}</Alert> : null}
      {done && !busy && !replaces ? <Success>Uploaded.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
        {busy ? "Uploading…" : submitLabel || (replaces ? "Upload the renewal" : "Upload")}
      </button>
    </form>
  );
}

/** One document: its kind, state, number, due line, file; Renew and Archive. */
function DocumentRow({ doc, onChanged }) {
  const [renewing, setRenewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const name = KIND_LABELS[doc.kind] || doc.kind;

  const archive = async () => {
    if (!confirmAction(`Archive ${name}? It stays in the history but no longer counts as current.`)) return;
    setBusy(true);
    setError(null);
    try {
      await hygieneApi.post(`fssai/documents/${encodeURIComponent(doc.id)}/archive`);
      onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="hy-set-item" style={{ display: "block" }}>
      <div className="hy-set-inline">
        <span className="hy-set-item-title">{name}</span>
        <span className={`hy-badge ${STATE_BADGE[doc.status?.state] || ""}`}>{STATE_LABEL[doc.status?.state] || doc.status?.state}</span>
      </div>
      <div className="hy-set-item-meta">
        {dueText(doc)}
        {doc.number ? ` · No. ${doc.number}` : ""}
      </div>
      <div className="hy-set-fs-links">
        <ViewFileButton path={docFilePath(doc.id)} name={doc.file_name || `${doc.kind}`} />
        <button type="button" className="hy-link" onClick={() => setRenewing((v) => !v)}>
          {renewing ? "Cancel renewal" : "Renew"}
        </button>
        <button type="button" className="hy-link hy-set-fs-danger" onClick={archive} disabled={busy}>
          {busy ? "Archiving…" : "Archive"}
        </button>
      </div>
      {error ? <Alert>{errorText(error)}</Alert> : null}
      {renewing ? (
        <div className="hy-set-fs-sub">
          <UploadForm
            kinds={[doc.kind]}
            propertyId={doc.property_id || undefined}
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

/** The licence as the FSSAI check found it, and the certificate upload while none is on file. */
function VerifiedLicence({ licence, propertyId, hasCertificate, onChanged }) {
  const rows = [
    ["Licence number", licence.number],
    ["Registered business", licence.registered_name],
    ["Licence type", licence.licence_type ? LICENCE_TYPES[licence.licence_type] : licence.licence_category],
    ["FSSAI status", licence.status_desc],
    ["Issued on", licence.issued_on ? day(licence.issued_on) : null],
    ["Valid until", licence.expires_on ? day(licence.expires_on) : null],
    ["Licensed premises", licence.address],
  ].filter((r) => r[1] !== null && r[1] !== undefined && r[1] !== "");
  return (
    <section className="hy-card" aria-label="Verified FSSAI licence">
      <div className="hy-set-inline" style={{ marginBottom: 4 }}>
        <h3 className="hy-set-h3" style={{ margin: 0 }}>Verified FSSAI licence</h3>
        <span className="hy-badge hy-badge-green">Verified with FSSAI</span>
      </div>
      <p className="hy-muted hy-small" style={{ margin: "0 0 10px" }}>
        Checked against FSSAI records on {day(licence.verified_at)}.
      </p>
      <dl className="hy-set-kv">
        {rows.map(([label, value]) => (
          <React.Fragment key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </React.Fragment>
        ))}
      </dl>
      {hasCertificate ? (
        <div style={{ marginTop: 10 }}><Success>The licence certificate is on file below.</Success></div>
      ) : (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--hy-line)" }}>
          <h4 className="hy-set-h4" style={{ marginTop: 0 }}>Upload the licence certificate</h4>
          <p className="hy-muted hy-small">
            Upload the certificate of this licence (PDF or photo). The number is filled in from FSSAI's records; add the
            dates printed on the certificate.
          </p>
          <UploadForm
            kinds={["fssai_licence"]}
            propertyId={propertyId}
            initialNumber={licence.number}
            initialIssuedOn={licence.issued_on}
            initialExpiresOn={licence.expires_on}
            submitLabel="Upload certificate"
            onDone={onChanged}
          />
        </div>
      )}
    </section>
  );
}

function PropertyVault({ propertyId, uploadKind }) {
  const q = useLoad(() => hygieneApi.get(`fssai/properties/${encodeURIComponent(propertyId)}/documents`), [propertyId]);
  const addRef = useRef(null);
  const ready = q.data !== undefined;
  useEffect(() => {
    if (uploadKind && ready) addRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [uploadKind, ready]);

  if (q.loading && q.data === undefined) return <Loading />;
  if (q.error && q.data === undefined) return <ErrorBox error={q.error} onRetry={q.reload} />;
  const data = q.data;
  if (!data.food_business) return <Note>The licence and document vault is for businesses that serve food.</Note>;
  const refresh = () => q.reload(true);
  const docs = data.documents || [];
  const current = docs.filter((d) => d.current);
  const earlier = docs.filter((d) => !d.current);
  const missingLicence = !current.some((d) => d.kind === "fssai_licence");

  return (
    <>
      {data.verified_licence ? (
        <VerifiedLicence
          licence={data.verified_licence}
          propertyId={data.property.id}
          hasCertificate={!missingLicence}
          onChanged={refresh}
        />
      ) : null}
      <LicenceForm key={data.property.id} data={data} onSaved={(next) => q.setData(next)} />
      {missingLicence && !data.verified_licence ? <Note>No FSSAI licence uploaded yet for this venue.</Note> : null}

      <section className="hy-card" aria-label="Current documents">
        <h3 className="hy-set-h3">Current documents</h3>
        {current.length === 0 ? (
          <p className="hy-muted" style={{ margin: 0 }}>No documents yet.</p>
        ) : (
          <ul className="hy-list">
            {current.map((d) => (
              <DocumentRow key={d.id} doc={d} onChanged={refresh} />
            ))}
          </ul>
        )}
      </section>

      <section className="hy-card" ref={addRef} aria-label="Add a document" style={{ scrollMarginTop: 80 }}>
        <h3 className="hy-set-h3">Add a document</h3>
        <UploadForm kinds={PROPERTY_KINDS} propertyId={propertyId} initialKind={uploadKind} onDone={refresh} />
      </section>

      {earlier.length > 0 ? (
        <details className="hy-card hy-set-fs-details">
          <summary>{earlier.length} earlier {earlier.length === 1 ? "version" : "versions"}</summary>
          <ul className="hy-list">
            {earlier.map((d) => (
              <li key={d.id} className="hy-row" style={{ flexWrap: "wrap", gap: 8 }}>
                <span>{KIND_LABELS[d.kind] || d.kind}</span>
                <span className="hy-muted hy-small">{d.archived_at ? "Archived" : "Replaced by a newer one"}</span>
                <ViewFileButton path={docFilePath(d.id)} name={d.file_name || d.kind} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

export default function DocumentsSettings({ params, go, back }) {
  const props = useProperties();
  const [chosen, setChosen] = useState(null);
  const kindParam = params.get("kind");
  const uploadKind = PROPERTY_KINDS.includes(kindParam) ? kindParam : undefined;
  const head = (
    <PageHead
      title="Licence & documents"
      subtitle="Keep the FSSAI licence and the dated documents an inspector asks for in one place. Each one shows when it is due."
      onBack={back}
      backLabel="Settings"
    />
  );

  if (props.loading && !props.data) return <>{head}<Loading /></>;
  if (props.error && !props.data) return <>{head}<ErrorBox error={props.error} onRetry={props.reload} /></>;
  const list = props.data || [];
  const initial = params.get("property");
  const preferred = initial && list.some((p) => p.id === initial) ? initial : null;
  const firstActive = list.find((p) => p.status === "active") || list[0];
  const propertyId = chosen || preferred || firstActive?.id || null;

  return (
    <>
      {head}
      {list.length > 1 ? (
        <Field label="Venue" htmlFor="documents-property">
          <select id="documents-property" className="hy-select" value={propertyId || ""} onChange={(e) => setChosen(e.target.value)}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
      ) : null}
      {propertyId === null ? (
        <Empty
          title="Add a venue first."
          action={<button type="button" className="hy-btn" onClick={() => go("properties")}>Venues & areas</button>}
        />
      ) : (
        <PropertyVault key={propertyId} propertyId={propertyId} uploadKind={uploadKind} />
      )}
    </>
  );
}
