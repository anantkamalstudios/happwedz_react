// The Departments, Outlets, Areas and Shifts tabs of a venue. Each lists what
// exists, edits a row in place and adds a new one; HygieneTrack answers every
// change with the whole venue (property page), which refreshes every tab.
import React, { useCallback, useState } from "react";
import {
  hygieneApi,
  errorText,
  fieldErrors,
  clearPropertiesCache,
} from "../../settings/common";
import {
  DEPARTMENT_KEYS,
  departmentKeyLabel,
  OUTLET_TYPES,
  outletTypeLabel,
  REQUIRED,
} from "./PropertyFields";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const enc = encodeURIComponent;

/**
 * A change inside venue `propertyId`: run(method, path, body) resolves with
 * the whole venue and hands it to onDetail. Own busy / error per use.
 */
export function usePropertyChange(propertyId, onDetail) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(
    async (method, path, body) => {
      setBusy(true);
      setError(null);
      try {
        const url = `properties/${enc(propertyId)}${path}`;
        const detail =
          method === "delete" ? await hygieneApi.del(url) : await hygieneApi[method](url, body);
        clearPropertiesCache();
        if (detail && detail.property) onDetail(detail);
        return detail;
      } catch (err) {
        setError(err);
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [propertyId, onDetail]
  );
  const reset = useCallback(() => setError(null), []);
  return { run, busy, error, reset };
}

const swallow = () => {};

function FormAlert({ error, shown = true }) {
  if (!error) return null;
  // Field messages show next to their fields; this line is for the rest.
  if (shown && Object.keys(fieldErrors(error)).length > 0) return null;
  return <div className="hy-alert" role="alert">{errorText(error)}</div>;
}

function InlineForm({ title, error, busy, submitLabel, onSubmit, onCancel, children }) {
  return (
    <form
      noValidate
      aria-label={title}
      className="hy-rep-inline-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <h3 className="hy-set-h3">{title}</h3>
      <FormAlert error={error} />
      {children}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Saving…" : submitLabel}
        </button>
        {onCancel ? (
          <button type="button" className="hy-btn" onClick={onCancel}>Cancel</button>
        ) : null}
      </div>
    </form>
  );
}

function ConfirmDelete({ name, busy, error, onYes, onNo }) {
  return (
    <div role="group" aria-label={`Delete ${name}`} className="hy-rep-inline-form">
      <p style={{ margin: "0 0 10px" }}>Delete {name}?</p>
      <FormAlert error={error} shown={false} />
      <div className="hy-set-inline">
        <button type="button" className="hy-btn hy-rep-danger" disabled={busy} onClick={onYes}>
          {busy ? "Deleting…" : "Delete"}
        </button>
        <button type="button" className="hy-btn" onClick={onNo}>Keep</button>
      </div>
    </div>
  );
}

function RowButtons({ name, onEdit, onDelete }) {
  return (
    <div className="hy-set-item-side">
      <button type="button" className="hy-btn hy-btn-sm" onClick={onEdit} aria-label={`Edit ${name}`}>Edit</button>
      {onDelete ? (
        <button type="button" className="hy-btn hy-btn-sm" onClick={onDelete} aria-label={`Delete ${name}`}>Delete</button>
      ) : null}
    </div>
  );
}

function Intro({ children }) {
  return <p className="hy-muted hy-small" style={{ marginTop: 0 }}>{children}</p>;
}

const required = (v) => (v.trim() ? {} : { name: REQUIRED });

// ----- Departments -----

/** The add form's "Other (type your own name)" choice. */
const OTHER = "__other__";

function DepartmentRow({ detail, department, onDetail }) {
  const id = detail.property.id;
  const update = usePropertyChange(id, onDetail);
  const toggle = usePropertyChange(id, onDetail);
  const heads = usePropertyChange(id, onDetail);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(department.name);
  const [standard, setStandard] = useState(department.default_key || "");
  const [headIds, setHeadIds] = useState(department.head_user_ids || []);
  const [problems, setProblems] = useState({});
  // The standard departments this one may stand for: its own and those no other department has.
  const free = DEPARTMENT_KEYS.filter(
    ([k]) => k === department.default_key || !detail.departments.some((d) => d.default_key === k)
  );
  const headNames = (detail.department_heads || [])
    .filter((h) => department.head_user_ids.includes(h.user_id))
    .map((h) => h.full_name);
  const on = department.status === "active";
  // A new head without this venue gets it (unticking takes it back).
  const gaining = (detail.department_heads || [])
    .filter((h) => headIds.includes(h.user_id) && !department.head_user_ids.includes(h.user_id))
    .filter((h) => h.has_property === false)
    .map((h) => h.full_name);

  const save = async () => {
    const found = required(name);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    try {
      const key = standard || null;
      if (name.trim() !== department.name || key !== department.default_key) {
        await update.run("patch", `/departments/${enc(department.id)}`, {
          ...(name.trim() !== department.name ? { name } : {}),
          ...(key !== department.default_key ? { standard_key: key } : {}),
        });
      }
      const same =
        headIds.length === department.head_user_ids.length &&
        headIds.every((h) => department.head_user_ids.includes(h));
      if (!same) await heads.run("put", `/departments/${enc(department.id)}/heads`, { user_ids: headIds });
      setEditing(false);
    } catch {
      // Shown from the change's error.
    }
  };

  const updErr = fieldErrors(update.error);
  return (
    <li className="hy-rep-row">
      <div className="hy-set-item" style={{ borderBottom: 0, padding: 0 }}>
        <div className="hy-set-item-main" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <input
            id={`dept-${department.id}-on`}
            type="checkbox"
            className="hy-rep-check"
            checked={on}
            disabled={toggle.busy}
            onChange={(e) =>
              toggle.run("patch", `/departments/${enc(department.id)}`, { status: e.target.checked ? "active" : "inactive" }).catch(swallow)
            }
            aria-label={`Use ${department.name}`}
          />
          <div style={{ minWidth: 0 }}>
            <div className="hy-set-item-title hy-set-inline" style={{ gap: 6 }}>
              {department.name}
              {department.default_key === null ? (
                <span className="hy-badge">Custom</span>
              ) : department.name !== departmentKeyLabel(department.default_key) ? (
                <span className="hy-badge">= {departmentKeyLabel(department.default_key)}</span>
              ) : null}
              {!on ? <span className="hy-badge">Off</span> : null}
            </div>
            <div className="hy-set-item-meta">
              Department heads: {headNames.length > 0 ? headNames.join(", ") : "none yet"}
            </div>
          </div>
        </div>
        {!editing ? (
          <RowButtons
            name={department.name}
            onEdit={() => {
              setName(department.name);
              setStandard(department.default_key || "");
              setHeadIds(department.head_user_ids);
              update.reset();
              heads.reset();
              setProblems({});
              setEditing(true);
            }}
          />
        ) : null}
      </div>
      <FormAlert error={toggle.error} shown={false} />
      {editing ? (
        <InlineForm
          title={`Edit ${department.name}`}
          error={update.error || heads.error}
          busy={update.busy || heads.busy}
          submitLabel="Save"
          onSubmit={save}
          onCancel={() => setEditing(false)}
        >
          <div className="hy-field">
            <label className="hy-label" htmlFor={`dept-${department.id}-name`}>Department name</label>
            <input id={`dept-${department.id}-name`} className="hy-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            {problems.name || updErr.name ? <div className="hy-field-error">{problems.name || updErr.name}</div> : null}
          </div>
          <div className="hy-field">
            <label className="hy-label" htmlFor={`dept-${department.id}-standard`}>Standard department</label>
            <select id={`dept-${department.id}-standard`} className="hy-select" value={standard} onChange={(e) => setStandard(e.target.value)}>
              <option value="">None (custom)</option>
              {free.map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
            <div className="hy-muted hy-small" style={{ marginTop: 4 }}>
              Link it to a standard department so its ready-made SOPs can be scheduled here.
            </div>
            {updErr.standard_key ? <div className="hy-field-error">{updErr.standard_key}</div> : null}
          </div>
          <fieldset className="hy-field">
            <legend className="hy-label">Department heads</legend>
            <div className="hy-muted hy-small">People with the Department Head role under Staff.</div>
            {(detail.department_heads || []).length === 0 ? (
              <p className="hy-muted hy-small">No department heads in your team yet. Add them under Staff.</p>
            ) : null}
            {(detail.department_heads || []).map((h) => (
              <label key={h.user_id} className="hy-set-toggle">
                <input
                  type="checkbox"
                  checked={headIds.includes(h.user_id)}
                  onChange={(e) =>
                    setHeadIds((list) =>
                      e.target.checked ? [...new Set([...list, h.user_id])] : list.filter((x) => x !== h.user_id)
                    )
                  }
                />
                <span>
                  {h.full_name} <span className="hy-muted" style={{ wordBreak: "break-all" }}>({h.email})</span>
                </span>
              </label>
            ))}
            {gaining.length > 0 ? (
              <div className="hy-note" role="status">
                {gaining.join(", ")} will also get access to {detail.property.name}. Unticking them later takes that
                access away again, unless you gave it under Staff.
              </div>
            ) : null}
          </fieldset>
        </InlineForm>
      ) : null}
    </li>
  );
}

export function DepartmentsTab({ detail, onDetail }) {
  const add = usePropertyChange(detail.property.id, onDetail);
  // Pick a standard department (linked, the name can be changed) or "Other" for a custom one.
  const free = DEPARTMENT_KEYS.filter(([k]) => !detail.departments.some((d) => d.default_key === k));
  const [choice, setChoice] = useState(free[0] ? free[0][0] : OTHER);
  const [name, setName] = useState(free[0] ? free[0][1] : "");
  const [problems, setProblems] = useState({});
  const pick = (value) => {
    setChoice(value);
    setName(value === OTHER ? "" : departmentKeyLabel(value));
    setProblems({});
  };
  const addErr = fieldErrors(add.error);

  return (
    <div>
      <Intro>
        Switch departments on or off, rename them, add your own and choose their department heads. A department linked
        to a standard one gets that department's ready-made SOPs and FSSAI tasks, whatever you call it.
      </Intro>
      {detail.departments.length === 0 ? (
        <p className="hy-muted">No departments yet.</p>
      ) : (
        <ul className="hy-list hy-card hy-rep-list" aria-label="Departments">
          {detail.departments.map((d) => (
            <DepartmentRow
              key={`${d.id}-${d.name}-${d.default_key}-${d.head_user_ids.join()}`}
              detail={detail}
              department={d}
              onDetail={onDetail}
            />
          ))}
        </ul>
      )}
      <InlineForm
        title="Add a department"
        error={add.error}
        busy={add.busy}
        submitLabel="Add department"
        onSubmit={async () => {
          const found = required(name);
          setProblems(found);
          if (Object.keys(found).length > 0) return;
          try {
            const data = await add.run("post", "/departments", { name, standard_key: choice === OTHER ? null : choice });
            const left = DEPARTMENT_KEYS.filter(([k]) => !(data?.departments || []).some((d) => d.default_key === k));
            setChoice(left[0] ? left[0][0] : OTHER);
            setName(left[0] ? left[0][1] : "");
          } catch {
            /* shown */
          }
        }}
      >
        <div className="hy-field">
          <label className="hy-label" htmlFor="new-department-standard">Department</label>
          <select id="new-department-standard" className="hy-select" value={choice} onChange={(e) => pick(e.target.value)}>
            {free.map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
            <option value={OTHER}>Other (type your own name)…</option>
          </select>
          {addErr.standard_key ? <div className="hy-field-error">{addErr.standard_key}</div> : null}
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="new-department-name">
            {choice === OTHER ? "Department name" : "Name your team sees"}
          </label>
          <input id="new-department-name" className="hy-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="hy-muted hy-small" style={{ marginTop: 4 }}>
            {choice === OTHER
              ? "A department of your own, e.g. Decor or Valet."
              : "Keep it, or use your venue's own name (e.g. Reception). It stays linked."}
          </div>
          {problems.name || addErr.name ? <div className="hy-field-error">{problems.name || addErr.name}</div> : null}
        </div>
      </InlineForm>
    </div>
  );
}

// ----- Outlets -----

function OutletFields({ idPrefix, value, onChange, errors }) {
  return (
    <div className="hy-set-form2">
      <div className="hy-set-span hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-name`}>Outlet name</label>
        <input id={`${idPrefix}-name`} className="hy-input" maxLength={120} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
        {errors.name ? <div className="hy-field-error">{errors.name}</div> : null}
      </div>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-type`}>Type</label>
        <select id={`${idPrefix}-type`} className="hy-select" value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value })}>
          <option value="">No type</option>
          {OUTLET_TYPES.map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
        {errors.type ? <div className="hy-field-error">{errors.type}</div> : null}
      </div>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-status`}>Status</label>
        <select id={`${idPrefix}-status`} className="hy-select" value={value.status} onChange={(e) => onChange({ ...value, status: e.target.value })}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        {errors.status ? <div className="hy-field-error">{errors.status}</div> : null}
      </div>
    </div>
  );
}

function OutletRow({ propertyId, outlet, onDetail }) {
  const update = usePropertyChange(propertyId, onDetail);
  const remove = usePropertyChange(propertyId, onDetail);
  const [mode, setMode] = useState("view");
  const [value, setValue] = useState({ name: outlet.name, type: outlet.type || "", status: outlet.status });
  const [problems, setProblems] = useState({});
  return (
    <li className="hy-rep-row">
      <div className="hy-set-item" style={{ borderBottom: 0, padding: 0 }}>
        <div className="hy-set-item-main">
          <div className="hy-set-item-title hy-set-inline" style={{ gap: 6 }}>
            {outlet.name}
            {outlet.status === "inactive" ? <span className="hy-badge">Inactive</span> : null}
          </div>
          {outlet.type ? <div className="hy-set-item-meta">{outletTypeLabel(outlet.type)}</div> : null}
        </div>
        {mode === "view" ? (
          <RowButtons
            name={outlet.name}
            onEdit={() => {
              update.reset();
              setProblems({});
              setValue({ name: outlet.name, type: outlet.type || "", status: outlet.status });
              setMode("edit");
            }}
            onDelete={() => {
              remove.reset();
              setMode("delete");
            }}
          />
        ) : null}
      </div>
      {mode === "edit" ? (
        <InlineForm
          title={`Edit ${outlet.name}`}
          error={update.error}
          busy={update.busy}
          submitLabel="Save"
          onSubmit={() => {
            const found = required(value.name);
            setProblems(found);
            if (Object.keys(found).length > 0) return;
            update
              .run("patch", `/outlets/${enc(outlet.id)}`, { name: value.name, type: value.type || null, status: value.status })
              .then(() => setMode("view"))
              .catch(swallow);
          }}
          onCancel={() => setMode("view")}
        >
          <OutletFields idPrefix={`outlet-${outlet.id}`} value={value} onChange={setValue} errors={{ ...fieldErrors(update.error), ...problems }} />
        </InlineForm>
      ) : null}
      {mode === "delete" ? (
        <ConfirmDelete
          name={outlet.name}
          busy={remove.busy}
          error={remove.error}
          onYes={() => remove.run("delete", `/outlets/${enc(outlet.id)}`).catch(swallow)}
          onNo={() => setMode("view")}
        />
      ) : null}
    </li>
  );
}

export function OutletsTab({ detail, onDetail }) {
  const create = usePropertyChange(detail.property.id, onDetail);
  const blank = { name: "", type: "", status: "active" };
  const [value, setValue] = useState(blank);
  const [problems, setProblems] = useState({});
  return (
    <div>
      <Intro>Restaurants, bars, cafés and banquet halls inside this venue.</Intro>
      {detail.outlets.length === 0 ? (
        <p className="hy-muted">No outlets yet.</p>
      ) : (
        <ul className="hy-list hy-card hy-rep-list" aria-label="Outlets">
          {detail.outlets.map((o) => (
            <OutletRow key={`${o.id}-${o.name}-${o.type || ""}-${o.status}`} propertyId={detail.property.id} outlet={o} onDetail={onDetail} />
          ))}
        </ul>
      )}
      <InlineForm
        title="Add an outlet"
        error={create.error}
        busy={create.busy}
        submitLabel="Add outlet"
        onSubmit={() => {
          const found = required(value.name);
          setProblems(found);
          if (Object.keys(found).length > 0) return;
          create
            .run("post", "/outlets", { name: value.name, type: value.type || null, status: value.status })
            .then(() => setValue(blank))
            .catch(swallow);
        }}
      >
        <OutletFields idPrefix="new-outlet" value={value} onChange={setValue} errors={{ ...fieldErrors(create.error), ...problems }} />
      </InlineForm>
    </div>
  );
}

// ----- Areas -----

function AreaFields({ idPrefix, detail, value, onChange, errors, keepDepartmentId = null }) {
  // Switched-off departments are not offered; the area's own one stays (marked switched off).
  const departments = detail.departments.filter((d) => d.status === "active" || d.id === keepDepartmentId);
  return (
    <div className="hy-set-form2">
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-name`}>Area name</label>
        <input id={`${idPrefix}-name`} className="hy-input" maxLength={120} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
        {errors.name ? <div className="hy-field-error">{errors.name}</div> : null}
      </div>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-department`}>Department</label>
        <select id={`${idPrefix}-department`} className="hy-select" value={value.department_id} onChange={(e) => onChange({ ...value, department_id: e.target.value })}>
          <option value="">No department</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.status === "active" ? d.name : `${d.name} · Switched off`}</option>
          ))}
        </select>
        {errors.department_id ? <div className="hy-field-error">{errors.department_id}</div> : null}
      </div>
    </div>
  );
}

export function AreasTab({ detail, onDetail }) {
  const id = detail.property.id;
  const create = usePropertyChange(id, onDetail);
  const update = usePropertyChange(id, onDetail);
  const remove = usePropertyChange(id, onDetail);
  const [value, setValue] = useState({ name: "", department_id: "" });
  const [problems, setProblems] = useState({});
  const [editing, setEditing] = useState(null);
  const [editValue, setEditValue] = useState({ name: "", department_id: "" });
  const deptName = (deptId) => detail.departments.find((d) => d.id === deptId)?.name;

  return (
    <div>
      <Intro>Named places, e.g. Main kitchen, Banquet hall 1 or Cold room 2.</Intro>
      {detail.areas.length === 0 ? (
        <p className="hy-muted">No areas yet.</p>
      ) : (
        <ul className="hy-list hy-card hy-rep-list" aria-label="Areas">
          {detail.areas.map((a) => (
            <li key={a.id} className="hy-rep-row">
              <div className="hy-set-item" style={{ borderBottom: 0, padding: 0 }}>
                <div className="hy-set-item-main">
                  <div className="hy-set-item-title">{a.name}</div>
                  <div className="hy-set-item-meta">{deptName(a.department_id) || "No department"}</div>
                </div>
                {editing?.id !== a.id ? (
                  <RowButtons
                    name={a.name}
                    onEdit={() => {
                      update.reset();
                      setEditValue({ name: a.name, department_id: a.department_id || "" });
                      setEditing({ id: a.id, mode: "edit" });
                    }}
                    onDelete={() => {
                      remove.reset();
                      setEditing({ id: a.id, mode: "delete" });
                    }}
                  />
                ) : null}
              </div>
              {editing?.id === a.id && editing.mode === "edit" ? (
                <InlineForm
                  title={`Edit ${a.name}`}
                  error={update.error}
                  busy={update.busy}
                  submitLabel="Save"
                  onSubmit={() => {
                    if (!editValue.name.trim()) return;
                    update
                      .run("patch", `/areas/${enc(a.id)}`, { name: editValue.name, department_id: editValue.department_id || null })
                      .then(() => setEditing(null))
                      .catch(swallow);
                  }}
                  onCancel={() => setEditing(null)}
                >
                  <AreaFields
                    idPrefix={`area-${a.id}`}
                    detail={detail}
                    keepDepartmentId={a.department_id}
                    value={editValue}
                    onChange={setEditValue}
                    errors={{ ...fieldErrors(update.error), ...(editValue.name.trim() ? {} : { name: REQUIRED }) }}
                  />
                </InlineForm>
              ) : null}
              {editing?.id === a.id && editing.mode === "delete" ? (
                <ConfirmDelete
                  name={a.name}
                  busy={remove.busy}
                  error={remove.error}
                  onYes={() => remove.run("delete", `/areas/${enc(a.id)}`).then(() => setEditing(null)).catch(swallow)}
                  onNo={() => setEditing(null)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <InlineForm
        title="Add an area"
        error={create.error}
        busy={create.busy}
        submitLabel="Add area"
        onSubmit={() => {
          const found = required(value.name);
          setProblems(found);
          if (Object.keys(found).length > 0) return;
          create
            .run("post", "/areas", { name: value.name, department_id: value.department_id || null })
            .then(() => setValue({ name: "", department_id: "" }))
            .catch(swallow);
        }}
      >
        <AreaFields idPrefix="new-area" detail={detail} value={value} onChange={setValue} errors={{ ...fieldErrors(create.error), ...problems }} />
      </InlineForm>
    </div>
  );
}

// ----- Shifts -----

function shiftProblems(v) {
  const found = {};
  if (!v.name.trim()) found.name = REQUIRED;
  if (!TIME.test(v.start_time)) found.start_time = "Use a time like 07:00.";
  if (!TIME.test(v.end_time)) found.end_time = "Use a time like 07:00.";
  else if (v.start_time === v.end_time) found.end_time = "The end must differ from the start.";
  return found;
}

/** An end before the start crosses midnight (Night 23:00–07:00). */
const crossesMidnight = (s) => s.end_time < s.start_time;

function ShiftFields({ idPrefix, value, onChange, errors }) {
  return (
    <div className="hy-rep-shift-fields">
      <div className="hy-field hy-rep-shift-name">
        <label className="hy-label" htmlFor={`${idPrefix}-name`}>Shift name</label>
        <input id={`${idPrefix}-name`} className="hy-input" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} />
        {errors.name ? <div className="hy-field-error">{errors.name}</div> : null}
      </div>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-start`}>Starts</label>
        <input id={`${idPrefix}-start`} type="time" className="hy-input" value={value.start_time} onChange={(e) => onChange({ ...value, start_time: e.target.value })} />
        {errors.start_time ? <div className="hy-field-error">{errors.start_time}</div> : null}
      </div>
      <div className="hy-field">
        <label className="hy-label" htmlFor={`${idPrefix}-end`}>Ends</label>
        <input id={`${idPrefix}-end`} type="time" className="hy-input" value={value.end_time} onChange={(e) => onChange({ ...value, end_time: e.target.value })} />
        {errors.end_time ? <div className="hy-field-error">{errors.end_time}</div> : null}
      </div>
    </div>
  );
}

export function ShiftsTab({ detail, onDetail }) {
  const id = detail.property.id;
  const create = usePropertyChange(id, onDetail);
  const update = usePropertyChange(id, onDetail);
  const remove = usePropertyChange(id, onDetail);
  const blank = { name: "", start_time: "", end_time: "" };
  const [value, setValue] = useState(blank);
  const [problems, setProblems] = useState({});
  const [editing, setEditing] = useState(null);
  const [editValue, setEditValue] = useState(blank);
  const [editProblems, setEditProblems] = useState({});

  return (
    <div>
      <Intro>Named time ranges, e.g. Morning 07:00–15:00. A shift may end after midnight.</Intro>
      {detail.shifts.length === 0 ? (
        <p className="hy-muted">No shifts yet.</p>
      ) : (
        <ul className="hy-list hy-card hy-rep-list" aria-label="Shifts">
          {detail.shifts.map((s) => (
            <li key={s.id} className="hy-rep-row">
              <div className="hy-set-item" style={{ borderBottom: 0, padding: 0 }}>
                <div className="hy-set-item-main">
                  <div className="hy-set-item-title">{s.name}</div>
                  <div className="hy-set-item-meta">
                    {s.start_time}–{s.end_time}
                    {crossesMidnight(s) ? " · ends the next day" : ""}
                  </div>
                </div>
                {editing?.id !== s.id ? (
                  <RowButtons
                    name={s.name}
                    onEdit={() => {
                      update.reset();
                      setEditProblems({});
                      setEditValue({ name: s.name, start_time: s.start_time, end_time: s.end_time });
                      setEditing({ id: s.id, mode: "edit" });
                    }}
                    onDelete={() => {
                      remove.reset();
                      setEditing({ id: s.id, mode: "delete" });
                    }}
                  />
                ) : null}
              </div>
              {editing?.id === s.id && editing.mode === "edit" ? (
                <InlineForm
                  title={`Edit ${s.name}`}
                  error={update.error}
                  busy={update.busy}
                  submitLabel="Save"
                  onSubmit={() => {
                    const found = shiftProblems(editValue);
                    setEditProblems(found);
                    if (Object.keys(found).length > 0) return;
                    update.run("patch", `/shifts/${enc(s.id)}`, editValue).then(() => setEditing(null)).catch(swallow);
                  }}
                  onCancel={() => setEditing(null)}
                >
                  <ShiftFields idPrefix={`shift-${s.id}`} value={editValue} onChange={setEditValue} errors={{ ...fieldErrors(update.error), ...editProblems }} />
                </InlineForm>
              ) : null}
              {editing?.id === s.id && editing.mode === "delete" ? (
                <ConfirmDelete
                  name={s.name}
                  busy={remove.busy}
                  error={remove.error}
                  onYes={() => remove.run("delete", `/shifts/${enc(s.id)}`).then(() => setEditing(null)).catch(swallow)}
                  onNo={() => setEditing(null)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <InlineForm
        title="Add a shift"
        error={create.error}
        busy={create.busy}
        submitLabel="Add shift"
        onSubmit={() => {
          const found = shiftProblems(value);
          setProblems(found);
          if (Object.keys(found).length > 0) return;
          create.run("post", "/shifts", value).then(() => setValue(blank)).catch(swallow);
        }}
      >
        <ShiftFields idPrefix="new-shift" value={value} onChange={setValue} errors={{ ...fieldErrors(create.error), ...problems }} />
      </InlineForm>
    </div>
  );
}
