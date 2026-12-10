// Settings of an SOP that live outside its versions (saved at once with their own button), from HygieneTrack's builder:
// Food handling (fssai/sops/:id/food-handling), per-property ranges (sops/:id/overrides/:propertyId), Submission summary
// (settings/notifications/sops/:id) and the staff-started log + follow-up checks (logs/sops/:id).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  enc,
  errText,
  fieldErrors,
  numberText,
  parseNumber,
  PROBLEMS,
  rangeText,
  useAction,
  useLoad,
} from "./sopShared";
import { Alert, Btn, Check, Select, TextInput } from "./sopUi";

// ----- Food handling ---------------------------------------------------------------------------------------------------

export function FoodHandlingSwitch({ sopId, value, disabled }) {
  const [checked, setChecked] = useState(value);
  const save = useAction((on) => hygieneApi.put(`fssai/sops/${enc(sopId)}/food-handling`, { food_handling: on }));
  return (
    <div className="hy-card">
      <Check
        label="Food Handling"
        hint="Only food handlers with a current medical certificate get this checklist (food businesses)."
        checked={checked}
        disabled={disabled || save.busy}
        onChange={async (next) => {
          setChecked(next);
          const r = await save.run(next);
          if (!r.ok) setChecked(!next);
        }}
      />
      {save.error ? <Alert>{errText(save.error)}</Alert> : null}
    </div>
  );
}

// ----- Ranges per property ---------------------------------------------------------------------------------------------

const FIELDS = ["range_min", "range_max", "critical_min", "critical_max"];
const FIELD_LABELS = { range_min: "Minimum", range_max: "Maximum", critical_min: "Critical Below", critical_max: "Critical Above" };

function OverrideForm({ detail, propertyId, items, canEdit, onSaved }) {
  const existing = detail.overrides.filter((o) => o.property_id === propertyId);
  const [rows, setRows] = useState(() =>
    Object.fromEntries(
      items.map((item) => {
        const o = existing.find((x) => x.item_key === item.key);
        const source = o || item;
        return [
          item.key,
          {
            on: Boolean(o),
            range_min: numberText(source.range_min),
            range_max: numberText(source.range_max),
            critical_min: numberText(source.critical_min),
            critical_max: numberText(source.critical_max),
          },
        ];
      })
    )
  );
  const [problems, setProblems] = useState({});
  const save = useAction((body) => hygieneApi.put(`sops/${enc(detail.sop.id)}/overrides/${enc(propertyId)}`, body));
  const server = fieldErrors(save.error);

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    const out = [];
    for (const item of items) {
      const row = rows[item.key];
      if (!row?.on) continue;
      const values = {};
      for (const f of FIELDS) {
        const n = parseNumber(row[f]);
        if (Number.isNaN(n)) found[`${item.key}.${f}`] = PROBLEMS.number;
        values[f] = n == null || Number.isNaN(n) ? null : n;
      }
      if (values.range_min == null && values.range_max == null) found[`${item.key}.range_min`] = PROBLEMS.boundNeeded;
      if (values.range_min != null && values.range_max != null && values.range_min >= values.range_max)
        found[`${item.key}.range_max`] = PROBLEMS.minBelowMax;
      if (values.critical_min != null && (values.range_min == null || values.critical_min >= values.range_min))
        found[`${item.key}.critical_min`] = values.range_min == null ? PROBLEMS.criticalMinNeedsMin : PROBLEMS.criticalMinBelow;
      if (values.critical_max != null && (values.range_max == null || values.critical_max <= values.range_max))
        found[`${item.key}.critical_max`] = values.range_max == null ? PROBLEMS.criticalMaxNeedsMax : PROBLEMS.criticalMaxAbove;
      out.push({ item_key: item.key, ...values });
    }
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await save.run({ items: out });
    if (r.ok) onSaved(r.data);
  };

  return (
    <form onSubmit={submit} noValidate>
      {save.error && Object.keys(server).length === 0 ? <Alert>{errText(save.error)}</Alert> : null}
      {Object.keys(server).length > 0 ? <Alert>{Object.values(server)[0]}</Alert> : null}
      <ul className="hy-sop-list">
        {items.map((item) => {
          const row = rows[item.key];
          if (!row) return null;
          const unit = item.type === "temperature" ? "°C" : item.unit;
          const set = (patch) => {
            save.reset();
            setRows((r) => ({ ...r, [item.key]: { ...row, ...patch } }));
          };
          return (
            <li key={item.key} style={{ display: "block" }}>
              <p className="hy-sop-item-title">{item.text.en}</p>
              <p className="hy-muted hy-small">SOP Range: {rangeText(item, unit) || "no range"}</p>
              <Check
                label={`Use a different range here for ${item.text.en}`}
                checked={row.on}
                disabled={!canEdit}
                onChange={(on) => set({ on })}
              />
              {row.on ? (
                <div className="hy-sop-two">
                  {FIELDS.map((f) => (
                    <TextInput
                      key={f}
                      label={FIELD_LABELS[f]}
                      inputMode="decimal"
                      value={row[f]}
                      disabled={!canEdit}
                      error={problems[`${item.key}.${f}`]}
                      onChange={(e) => set({ [f]: e.target.value })}
                    />
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {canEdit ? (
        <Btn variant="primary" type="submit" busy={save.busy}>
          Save Ranges
        </Btn>
      ) : null}
    </form>
  );
}

export function RangeOverrides({ detail, options, onDetail }) {
  const items = (detail.working?.items || []).filter((i) => (i.type === "number" || i.type === "temperature") && i.key);
  const properties = options.properties.filter((p) => detail.sop.property_ids.includes(p.id));
  const [propertyId, setPropertyId] = useState(properties[0]?.id || "");
  const [savedFor, setSavedFor] = useState(null);
  const manageable = (id) =>
    options.manage.some(
      (m) => m.property_id === id && (detail.sop.department_key == null || m.department_keys.includes(detail.sop.department_key))
    );
  const canEdit = detail.sop.status !== "archived" && manageable(propertyId);
  const existing = detail.overrides.filter((o) => o.property_id === propertyId);

  return (
    <section className="hy-card">
      <h2 className="hy-sop-h2">Ranges Per Property</h2>
      <p className="hy-muted hy-small">
        A property can use its own allowed range for the saved Number and Temperature items. Without one, the SOP's range
        is used.
      </p>
      {items.length === 0 || properties.length === 0 ? (
        <p className="hy-muted hy-small">
          {items.length === 0 ? "No saved Number or Temperature items." : "This SOP applies to no property you can see."}
        </p>
      ) : (
        <>
          <Select
            label="Property"
            value={propertyId}
            onChange={(e) => {
              setPropertyId(e.target.value);
              setSavedFor(null);
            }}
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          {!canEdit ? <p className="hy-muted hy-small">You can view these ranges but not change them.</p> : null}
          {savedFor === propertyId ? <Alert tone="success">Ranges saved.</Alert> : null}
          <OverrideForm
            key={`${propertyId}:${JSON.stringify(existing)}:${items.map((i) => i.key).join(",")}`}
            detail={detail}
            propertyId={propertyId}
            items={items}
            canEdit={canEdit}
            onSaved={(d) => {
              setSavedFor(propertyId);
              onDetail(d);
            }}
          />
        </>
      )}
    </section>
  );
}

// ----- Submission summary ----------------------------------------------------------------------------------------------

export function SubmissionSummary({ sopId }) {
  const query = useLoad(() => hygieneApi.get(`settings/notifications/sops/${enc(sopId)}`), sopId);
  const save = useAction((value) => hygieneApi.put(`settings/notifications/sops/${enc(sopId)}`, { submission_summary: value }));
  // A detail of the page: nothing while it loads or when it cannot be read.
  if (!query.data) return null;
  const s = query.data;
  const readOnly = !s.can_manage;
  const run = async (v) => {
    const r = await save.run(v);
    if (r.ok) query.setData(r.data);
  };
  return (
    <section className="hy-card">
      <h2 className="hy-sop-h2">Submission Summary</h2>
      {save.error ? <Alert>{errText(save.error)}</Alert> : null}
      <Check
        label="Send a summary to the Department Head when submitted"
        checked={s.submission_summary}
        disabled={readOnly || save.busy}
        onChange={run}
      />
      <p className="hy-muted hy-small">
        Compliant items, exceptions, photos, who submitted it and when, with a link to the full report. GMs and Owners can
        turn it on for themselves in My notifications.{" "}
        {s.has_critical ? "Default for this SOP: on (it has a critical item)." : "Default for this SOP: off (it has no critical item)."}
      </p>
      <div className="hy-sop-inline">
        {s.is_default ? (
          <p className="hy-muted hy-small">Following the default.</p>
        ) : !readOnly ? (
          <Btn small busy={save.busy} onClick={() => run(null)}>
            Use The Default
          </Btn>
        ) : null}
        {readOnly ? <p className="hy-muted hy-small">Only someone who may change this SOP can change this.</p> : null}
        {save.done ? <span className="hy-small" style={{ color: "var(--hy-green)" }}>Saved.</span> : null}
      </div>
    </section>
  );
}

// ----- Staff-started log and timers --------------------------------------------------------------------------------------

const MAX_FOLLOW_UPS = 5;

function timeText(value) {
  const n = Number(value);
  if (!/^\d+$/.test(String(value).trim()) || n < 1) return undefined;
  const hours = Math.floor(n / 60);
  const minutes = n % 60;
  const time = hours === 0 ? `${minutes} min` : minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
  return `${time} after the submit`;
}

function LogEditor({ data, onSaved, goSop, justSaved }) {
  const readOnly = !data.can_manage;
  const [onDemand, setOnDemand] = useState(data.on_demand);
  const [reheat, setReheat] = useState(data.reheat_once);
  const [nextId, setNextId] = useState(data.follow_ups.length + 1);
  const [rows, setRows] = useState(
    data.follow_ups.map((f, i) => ({ id: i + 1, follow_up_sop_id: f.follow_up_sop_id, after_minutes: String(f.after_minutes) }))
  );
  const [problems, setProblems] = useState({});
  const save = useAction((body) => hygieneApi.put(`logs/sops/${enc(data.sop_id)}`, body));
  const server = fieldErrors(save.error);
  const errors = { ...server, ...problems };
  const saved = new Map(data.follow_ups.map((f) => [f.follow_up_sop_id, f]));
  const candidates = new Map(data.candidates.map((c) => [c.id, c]));
  const change = (id, patch) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const submit = async () => {
    const found = {};
    const seen = new Set();
    rows.forEach((r, i) => {
      const n = Number(r.after_minutes);
      if (!r.follow_up_sop_id) found[`follow_ups.${i}.follow_up_sop_id`] = "Choose the SOP.";
      if (!/^\d+$/.test(r.after_minutes.trim()) || n < 1 || n > 1440) found[`follow_ups.${i}.after_minutes`] = "Enter 1 to 1,440 minutes.";
      else if (r.follow_up_sop_id) {
        const key = `${r.follow_up_sop_id}:${n}`;
        if (seen.has(key)) found[`follow_ups.${i}.after_minutes`] = "This check is listed twice.";
        seen.add(key);
      }
    });
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await save.run({
      on_demand: onDemand,
      reheat_once: reheat,
      follow_ups: rows.map((x) => ({ follow_up_sop_id: x.follow_up_sop_id, after_minutes: Number(x.after_minutes) })),
    });
    if (r.ok) onSaved(r.data);
  };

  return (
    <section className="hy-card">
      <h2 className="hy-sop-h2">Staff-Started Log And Timers</h2>
      <p className="hy-muted hy-small">For FSSAI food logs: staff start the log when it happens, and HygieneTrack sends the timed checks.</p>
      {readOnly ? <Alert tone="info">You can view these settings but not change them.</Alert> : null}
      <Check
        label="Started By Staff"
        hint="Staff start it themselves when it happens (a delivery arrives, a batch is cooked) by replying LOG on WhatsApp. A manager can also start it for someone in Checklists. Schedules still work too."
        checked={onDemand}
        disabled={readOnly}
        onChange={setOnDemand}
      />
      <Check
        label="Reheating Log"
        hint={
          data.has_batch_item || reheat
            ? "A batch label reheated at the same property in the last 24 hours is refused: high-risk food is reheated only once (FSSAI). A manager starting the log in Checklists may allow it."
            : "Mark a Text item as the batch label first (Edit an item → Batch label)."
        }
        checked={reheat}
        disabled={readOnly || (!data.has_batch_item && !reheat)}
        onChange={setReheat}
        error={errors.reheat_once}
      />
      <fieldset className="hy-sop-fieldset" style={{ marginTop: 10 }}>
        <legend className="hy-sop-h3">Follow-Up Checks</legend>
        <p className="hy-muted hy-small">
          When a run of this SOP is submitted, HygieneTrack sends each check to the same person after the minutes you set,
          with the batch label, like any due checklist (with its reminders and escalation). FSSAI examples: cooling 120 and
          360, thawing in running water 90 and 720, hot holding 120.
        </p>
        {errors.follow_ups ? <div className="hy-field-error">{errors.follow_ups}</div> : null}
        {rows.length === 0 ? <p className="hy-muted hy-small">No follow-up checks.</p> : null}
        {rows.map((row, i) => {
          const chosen = candidates.get(row.follow_up_sop_id);
          const kept = saved.get(row.follow_up_sop_id);
          return (
            <div key={row.id} className="hy-sop-box">
              <div className="hy-sop-two">
                <Select
                  label={`Check ${i + 1}`}
                  value={row.follow_up_sop_id}
                  disabled={readOnly}
                  error={errors[`follow_ups.${i}.follow_up_sop_id`]}
                  onChange={(e) => change(row.id, { follow_up_sop_id: e.target.value })}
                >
                  <option value="">Choose An SOP</option>
                  {data.candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <TextInput
                  label="After (Minutes)"
                  inputMode="numeric"
                  value={row.after_minutes}
                  disabled={readOnly}
                  hint={timeText(row.after_minutes)}
                  error={errors[`follow_ups.${i}.after_minutes`]}
                  onChange={(e) => change(row.id, { after_minutes: e.target.value })}
                />
              </div>
              {chosen?.status === "draft" ? (
                <p className="hy-small" style={{ color: "var(--hy-amber)" }}>
                  Not published yet: no check is sent until you publish it.{" "}
                  <button type="button" className="hy-link" onClick={() => goSop(chosen.id)}>
                    Open {chosen.name}
                  </button>
                </p>
              ) : null}
              {kept && kept.missing_properties > 0 ? (
                <p className="hy-small" style={{ color: "var(--hy-amber)" }}>
                  It does not apply to every property of this SOP: no check is sent there.
                </p>
              ) : null}
              {!readOnly ? (
                <Btn small variant="ghost" onClick={() => setRows((list) => list.filter((r) => r.id !== row.id))}>
                  Remove
                </Btn>
              ) : null}
            </div>
          );
        })}
        {!readOnly ? (
          <div className="hy-sop-inline">
            <Btn
              small
              disabled={rows.length >= MAX_FOLLOW_UPS}
              onClick={() => {
                setRows((list) => [...list, { id: nextId, follow_up_sop_id: "", after_minutes: "" }]);
                setNextId((n) => n + 1);
              }}
            >
              Add A Follow-Up Check
            </Btn>
            {rows.length >= MAX_FOLLOW_UPS ? <span className="hy-muted hy-small">At most 5 follow-up checks.</span> : null}
          </div>
        ) : null}
      </fieldset>
      {save.error && Object.keys(server).length === 0 ? <Alert>{errText(save.error)}</Alert> : null}
      {!readOnly ? (
        <div className="hy-sop-inline">
          <Btn variant="primary" busy={save.busy} onClick={submit}>
            Save Log Settings
          </Btn>
          {save.done || justSaved ? <span className="hy-small" style={{ color: "var(--hy-green)" }}>Saved. It applies at once.</span> : null}
        </div>
      ) : null}
    </section>
  );
}

export function LogSettings({ sopId, goSop }) {
  const query = useLoad(() => hygieneApi.get(`logs/sops/${enc(sopId)}`), sopId);
  const [saved, setSaved] = useState(false);
  if (!query.data) return null;
  return (
    <LogEditor
      key={JSON.stringify(query.data)}
      data={query.data}
      justSaved={saved}
      onSaved={(d) => {
        setSaved(true);
        query.setData(d);
      }}
      goSop={goSop}
    />
  );
}
