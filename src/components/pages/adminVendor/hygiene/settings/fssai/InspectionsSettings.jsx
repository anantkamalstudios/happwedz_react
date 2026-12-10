// Hygiene → Settings → Inspections & notices (HygieneTrack FSSAI step 3). Per
// venue: Improvement Notices with "X of Y fixed" and the days left, inspector
// visits, food samples; record a visit, a notice as printed (its deficiencies,
// one per line, become corrective actions), a sample and its lab result.
// URL param: property (venue id).
import React, { useState } from "react";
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
  formError,
  fieldErrors,
} from "../common";
import { AreaField, InputField, NoticeProgressLine } from "./fssaiShared";
import { day, indiaToday } from "./fssaiUtils";
import "./fssai.css";

/** A whole number written in a text field (empty: none). */
const isWholeText = (s) => s.trim() === "" || /^\d+$/.test(s.trim());
const num = (s) => (s.trim() === "" ? null : Number(s.trim()));

/** Run a save with busy / error / done state. */
function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const run = async (fn) => {
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      const r = await fn();
      setDone(true);
      return r;
    } catch (err) {
      setError(err);
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, done, run, setDone };
}

const EMPTY_NOTICE = { number: "", issued: "", deadline: "", officer: "", summary: "", visit: "", items: "" };

function NoticeForm({ propertyId, visits, onSaved }) {
  const save = useSave();
  const [form, setForm] = useState(EMPTY_NOTICE);
  const items = form.items
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const server = fieldErrors(save.error);
  const itemKeys = Object.keys(server).filter((k) => k === "items" || k.startsWith("items."));
  const itemsError = itemKeys.length ? itemKeys.map((k) => server[k]).join(" ") : undefined;
  const formLine = formError(save.error, ["notice_number", "issued_on", "deadline_on", "officer_name", "summary", "visit_id", ...itemKeys]);

  const submit = async (e) => {
    e.preventDefault();
    const ok = await save.run(() =>
      hygieneApi.post(`fssai/properties/${encodeURIComponent(propertyId)}/notices`, {
        notice_number: form.number.trim(),
        issued_on: form.issued,
        deadline_on: form.deadline,
        officer_name: form.officer.trim() || null,
        summary: form.summary.trim() || null,
        visit_id: form.visit || null,
        items,
      })
    );
    if (ok !== undefined) {
      setForm(EMPTY_NOTICE);
      onSaved();
    }
  };

  const countLabel =
    items.length === 0 ? "Save the notice" : `Save the notice with ${items.length} ${items.length === 1 ? "deficiency" : "deficiencies"}`;

  return (
    <form onSubmit={submit} noValidate aria-label="Record a notice">
      <div className="hy-set-fs-grid3">
        <InputField id="notice-number" label="Notice number" value={form.number} maxLength={60} error={server.notice_number}
          onChange={(e) => setForm({ ...form, number: e.target.value })} />
        <InputField id="notice-issued" type="date" label="Notice date" value={form.issued} error={server.issued_on}
          onChange={(e) => setForm({ ...form, issued: e.target.value })} />
        <InputField id="notice-deadline" type="date" label="Deadline" hint="Exactly as printed on the notice." value={form.deadline}
          error={server.deadline_on} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
      </div>
      <div className="hy-set-fs-grid2">
        <InputField id="notice-officer" label="Officer" value={form.officer} maxLength={120} error={server.officer_name}
          onChange={(e) => setForm({ ...form, officer: e.target.value })} />
        {visits.length > 0 ? (
          <Field label="From the visit" error={server.visit_id} htmlFor="notice-visit">
            <select id="notice-visit" className="hy-select" value={form.visit} onChange={(e) => setForm({ ...form, visit: e.target.value })}>
              <option value="">Not linked to a visit</option>
              {visits.map((v) => (
                <option key={v.id} value={v.id}>{`${day(v.visited_on)} · ${v.officer_name}`}</option>
              ))}
            </select>
          </Field>
        ) : null}
      </div>
      <AreaField id="notice-items" rows={5} label="Deficiencies"
        hint="One per line. Each becomes a corrective action to fix with a photo."
        value={form.items} error={itemsError} onChange={(v) => setForm({ ...form, items: v })} />
      <AreaField id="notice-summary" rows={2} label="Summary in English"
        hint="Optional. Useful when the notice is in Marathi; the original stays in the file."
        value={form.summary} error={server.summary} onChange={(v) => setForm({ ...form, summary: v })} />
      {formLine ? <Alert>{formLine}</Alert> : null}
      {save.done && !save.busy ? <Success>Notice saved.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
        {save.busy ? "Saving…" : countLabel}
      </button>
    </form>
  );
}

const EMPTY_VISIT = { date: "", officer: "", authority: "", checklist: "", score: "", outOf: "", outcome: "" };

function VisitForm({ propertyId, onSaved }) {
  const save = useSave();
  const [form, setForm] = useState(EMPTY_VISIT);
  const [local, setLocal] = useState({});
  const server = { ...fieldErrors(save.error), ...local };
  const formLine = formError(save.error, ["visited_on", "officer_name", "authority", "checklist_type", "score", "score_out_of", "outcome"]);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!isWholeText(form.score)) found.score = "Enter a whole number.";
    if (!isWholeText(form.outOf)) found.score_out_of = "Enter a whole number.";
    const score = isWholeText(form.score) ? num(form.score) : null;
    const outOf = isWholeText(form.outOf) ? num(form.outOf) : null;
    if (!found.score && score !== null && outOf !== null && score > outOf) found.score = "The score is more than the checklist's total.";
    setLocal(found);
    if (Object.keys(found).length) return;
    const ok = await save.run(() =>
      hygieneApi.post(`fssai/properties/${encodeURIComponent(propertyId)}/visits`, {
        visited_on: form.date,
        officer_name: form.officer.trim(),
        authority: form.authority.trim() || null,
        checklist_type: form.checklist.trim() || null,
        score,
        score_out_of: outOf,
        outcome: form.outcome.trim() || null,
      })
    );
    if (ok !== undefined) {
      setForm(EMPTY_VISIT);
      onSaved();
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-label="Log a visit">
      <div className="hy-set-fs-grid3">
        <InputField id="visit-date" type="date" label="Visit date" value={form.date} error={server.visited_on}
          onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <InputField id="visit-officer" label="Officer" value={form.officer} maxLength={120} error={server.officer_name}
          onChange={(e) => setForm({ ...form, officer: e.target.value })} />
        <InputField id="visit-authority" label="Authority" hint="For example FDA Maharashtra or the municipal corporation."
          value={form.authority} maxLength={120} error={server.authority} onChange={(e) => setForm({ ...form, authority: e.target.value })} />
      </div>
      <div className="hy-set-fs-grid3">
        <InputField id="visit-checklist" label="Checklist used" value={form.checklist} maxLength={120} error={server.checklist_type}
          onChange={(e) => setForm({ ...form, checklist: e.target.value })} />
        <InputField id="visit-score" inputMode="numeric" label="Score" value={form.score} error={server.score}
          onChange={(e) => setForm({ ...form, score: e.target.value })} />
        <InputField id="visit-out-of" inputMode="numeric" label="Out of" value={form.outOf} error={server.score_out_of}
          onChange={(e) => setForm({ ...form, outOf: e.target.value })} />
      </div>
      <InputField id="visit-outcome" label="Outcome" value={form.outcome} maxLength={1000} error={server.outcome}
        onChange={(e) => setForm({ ...form, outcome: e.target.value })} />
      {formLine ? <Alert>{formLine}</Alert> : null}
      {save.done && !save.busy ? <Success>Visit saved.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
        {save.busy ? "Saving…" : "Save the visit"}
      </button>
    </form>
  );
}

function SampleForm({ propertyId, onSaved }) {
  const save = useSave();
  const [form, setForm] = useState({ item: "", batch: "", date: "" });
  const [local, setLocal] = useState({});
  const server = { ...fieldErrors(save.error), ...local };
  const formLine = formError(save.error, ["item_name", "batch", "sampled_on"]);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.date && form.date > indiaToday()) found.sampled_on = "The sample date is in the future.";
    setLocal(found);
    if (Object.keys(found).length) return;
    const ok = await save.run(() =>
      hygieneApi.post(`fssai/properties/${encodeURIComponent(propertyId)}/samples`, {
        item_name: form.item.trim(),
        batch: form.batch.trim() || null,
        sampled_on: form.date,
      })
    );
    if (ok !== undefined) {
      setForm({ item: "", batch: "", date: "" });
      onSaved();
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-label="Record a food sample">
      <div className="hy-set-fs-grid3">
        <InputField id="sample-item" label="Item" value={form.item} maxLength={120} error={server.item_name}
          onChange={(e) => setForm({ ...form, item: e.target.value })} />
        <InputField id="sample-batch" label="Batch" value={form.batch} maxLength={60} error={server.batch}
          onChange={(e) => setForm({ ...form, batch: e.target.value })} />
        <InputField id="sample-date" type="date" label="Date taken" value={form.date} max={indiaToday()} error={server.sampled_on}
          onChange={(e) => setForm({ ...form, date: e.target.value })} />
      </div>
      {formLine ? <Alert>{formLine}</Alert> : null}
      {save.done && !save.busy ? <Success>Sample saved.</Success> : null}
      <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
        {save.busy ? "Saving…" : "Save the sample"}
      </button>
    </form>
  );
}

/** The lab result of a sample, its date and the last day to appeal (PUT /fssai/samples/:id). */
function SampleResultForm({ sample, onSaved, onCancel }) {
  const save = useSave();
  const [form, setForm] = useState({
    result: sample.lab_result || "",
    resultOn: sample.result_on ? String(sample.result_on).slice(0, 10) : "",
    appeal: sample.appeal_until ? String(sample.appeal_until).slice(0, 10) : "",
    notes: sample.notes || "",
  });
  const [local, setLocal] = useState({});
  const server = { ...fieldErrors(save.error), ...local };
  const formLine = formError(save.error, ["lab_result", "result_on", "appeal_until", "notes"]);
  const idBase = `sample-${sample.id}`;

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (form.resultOn && form.resultOn > indiaToday()) found.result_on = "The result date is in the future.";
    else if (form.resultOn && sample.sampled_on && form.resultOn < String(sample.sampled_on).slice(0, 10)) {
      found.result_on = "The result date is before the sample date.";
    }
    if (form.appeal && form.resultOn && form.appeal < form.resultOn) found.appeal_until = "The appeal date is before the result date.";
    setLocal(found);
    if (Object.keys(found).length) return;
    const ok = await save.run(() =>
      hygieneApi.put(`fssai/samples/${encodeURIComponent(sample.id)}`, {
        lab_result: form.result.trim() || null,
        result_on: form.resultOn || null,
        appeal_until: form.appeal || null,
        notes: form.notes.trim() || null,
      })
    );
    if (ok !== undefined) onSaved();
  };

  return (
    <form onSubmit={submit} noValidate aria-label={`Record the lab result for ${sample.item_name}`}>
      <InputField id={`${idBase}-result`} label="Lab result" hint="As written in the analysis report, for example Conforms or Unsafe."
        value={form.result} maxLength={1000} error={server.lab_result} onChange={(e) => setForm({ ...form, result: e.target.value })} />
      <div className="hy-set-fs-grid2">
        <InputField id={`${idBase}-result-on`} type="date" label="Result date" value={form.resultOn} max={indiaToday()}
          error={server.result_on} onChange={(e) => setForm({ ...form, resultOn: e.target.value })} />
        <InputField id={`${idBase}-appeal`} type="date" label="Appeal until" hint="The last day to appeal against the result."
          value={form.appeal} error={server.appeal_until} onChange={(e) => setForm({ ...form, appeal: e.target.value })} />
      </div>
      <InputField id={`${idBase}-notes`} label="Notes" value={form.notes} maxLength={2000} error={server.notes}
        onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      {formLine ? <Alert>{formLine}</Alert> : null}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
          {save.busy ? "Saving…" : "Save the result"}
        </button>
        <button type="button" className="hy-btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function SampleRow({ sample, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const meta = [
    sample.lab_result ? `Result: ${sample.lab_result}` : "Waiting for the lab result",
    sample.result_on ? `Result on ${day(sample.result_on)}` : null,
    sample.appeal_until ? `Appeal until ${day(sample.appeal_until)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="hy-set-item" style={{ display: "block" }}>
      <div className="hy-set-item-title">
        {sample.item_name}
        {sample.batch ? ` · ${sample.batch}` : ""} · {day(sample.sampled_on)}
      </div>
      <div className="hy-set-item-meta">{meta}</div>
      {sample.notes ? <div className="hy-set-item-meta">{sample.notes}</div> : null}
      {saved && !editing ? <Success>Result saved.</Success> : null}
      {!editing ? (
        <button
          type="button"
          className="hy-link"
          style={{ minHeight: 36 }}
          aria-label={`Record the lab result for ${sample.item_name}`}
          onClick={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          {sample.lab_result ? "Change the result" : "Record the result"}
        </button>
      ) : (
        <div className="hy-set-fs-sub">
          <SampleResultForm
            sample={sample}
            onSaved={() => {
              setSaved(true);
              setEditing(false);
              onSaved();
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      )}
    </li>
  );
}

function PropertyInspections({ propertyId, open }) {
  const q = useLoad(() => hygieneApi.get(`fssai/properties/${encodeURIComponent(propertyId)}/inspections`), [propertyId]);
  if (q.loading && q.data === undefined) return <Loading />;
  if (q.error && q.data === undefined) return <ErrorBox error={q.error} onRetry={q.reload} />;
  const data = q.data;
  if (!data.food_business) return <Note>Inspections and notices are for businesses that serve food.</Note>;
  const refresh = () => q.reload(true);
  const notices = data.notices || [];
  const visits = data.visits || [];
  const samples = data.samples || [];

  return (
    <>
      <section className="hy-card" aria-label="Improvement notices">
        <h3 className="hy-set-h3">Improvement notices</h3>
        {notices.length === 0 ? (
          <p className="hy-muted" style={{ margin: 0 }}>No notices. Record one when an officer issues it.</p>
        ) : (
          <ul className="hy-list">
            {notices.map((n) => (
              <li key={n.id} className="hy-set-item" style={{ display: "block" }}>
                <button type="button" className="hy-link" style={{ fontSize: 15 }} onClick={() => open("inspection", { id: n.id })}>
                  Notice {n.notice_number}
                </button>
                <div className="hy-set-item-meta">Deadline {day(n.deadline_on)}</div>
                <div style={{ marginTop: 4 }}><NoticeProgressLine notice={n} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hy-card" aria-label="Record a notice">
        <h3 className="hy-set-h3">Record a notice</h3>
        <NoticeForm propertyId={propertyId} visits={visits} onSaved={refresh} />
      </section>

      <section className="hy-card" aria-label="Inspector visits">
        <h3 className="hy-set-h3">Inspector visits</h3>
        {visits.length === 0 ? (
          <p className="hy-muted" style={{ margin: 0 }}>No visits logged.</p>
        ) : (
          <ul className="hy-list">
            {visits.map((v) => (
              <li key={v.id} className="hy-set-item" style={{ display: "block" }}>
                <div className="hy-set-item-title">
                  {day(v.visited_on)} · {v.officer_name}
                  {v.authority ? ` (${v.authority})` : ""}
                </div>
                {v.score !== null && v.score !== undefined ? (
                  <div className="hy-set-item-meta">
                    Score {v.score} of {v.score_out_of ?? 0} {v.checklist_type || ""}
                  </div>
                ) : null}
                {v.outcome ? <div className="hy-set-item-meta">{v.outcome}</div> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="hy-card hy-set-fs-details">
        <summary>Log a visit</summary>
        <VisitForm propertyId={propertyId} onSaved={refresh} />
      </details>

      <section className="hy-card" aria-label="Food samples">
        <h3 className="hy-set-h3">Food samples</h3>
        {samples.length === 0 ? (
          <p className="hy-muted" style={{ margin: 0 }}>No samples taken.</p>
        ) : (
          <ul className="hy-list">
            {samples.map((s) => (
              <SampleRow key={s.id} sample={s} onSaved={refresh} />
            ))}
          </ul>
        )}
      </section>

      <details className="hy-card hy-set-fs-details">
        <summary>Record a food sample</summary>
        <SampleForm propertyId={propertyId} onSaved={refresh} />
      </details>
    </>
  );
}

export default function InspectionsSettings({ params, go, open, back }) {
  const props = useProperties();
  const [chosen, setChosen] = useState(null);
  const head = (
    <PageHead
      title="Inspections & notices"
      subtitle="Log every FDA visit, keep each Improvement Notice exactly as printed, and fix its deficiencies with photo proof before the re-inspection."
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
        <Field label="Venue" htmlFor="inspections-property">
          <select id="inspections-property" className="hy-select" value={propertyId || ""} onChange={(e) => setChosen(e.target.value)}>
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
        <PropertyInspections key={propertyId} propertyId={propertyId} open={open} />
      )}
    </>
  );
}
