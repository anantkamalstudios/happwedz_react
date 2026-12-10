// Settings → Escalation rules, per venue: reminders to the assignee, the
// escalation ladder (Department Head, General Manager, Owner: minutes after the
// deadline), who gets critical alerts at once, and a department's own ladder.
// HygieneTrack: GET settings/escalation, PUT settings/escalation/:propertyId,
// PUT / DELETE settings/escalation/:propertyId/departments/:departmentId.
// Every call answers with the whole settings, which replace the screen's copy.
import React, { useState } from "react";
import { hygieneApi, useLoad, Loaded, PageHead, Field, Alert, Empty, Sheet, errorText, fieldErrors } from "./common";

const LIMITS = { reminderBefore: { min: 1, max: 120 }, reminderAfter: { min: 0, max: 120 }, ladder: { min: 0, max: 239 } };
const ALERT_ROLES = [
  ["department_head", "Department Head"],
  ["general_manager", "General Manager"],
  ["owner", "Owner"],
];
const enc = encodeURIComponent;

/** "" → null (allowed only where null means "use the default"). */
const toNumber = (v) => (String(v).trim() === "" ? null : Number(v));
const text = (n) => (n === null || n === undefined ? "" : String(n));
const ladderText = (v) => ({
  department_head_minutes: text(v.department_head_minutes),
  general_manager_minutes: text(v.general_manager_minutes),
  owner_minutes: text(v.owner_minutes),
});

function NumberField({ id, label, hint, value, error, onChange, min, max }) {
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error}>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} className="hy-input" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

function LadderFields({ prefix, value, onChange, errors }) {
  const r = LIMITS.ladder;
  return (
    <div className="hy-set-form3">
      <NumberField
        id={`${prefix}-dh`}
        label="Department Head"
        hint="Empty = each schedule's grace period (15 minutes by default)."
        value={value.department_head_minutes}
        error={errors.department_head_minutes}
        onChange={(v) => onChange({ department_head_minutes: v })}
        {...r}
      />
      <NumberField id={`${prefix}-gm`} label="General Manager" value={value.general_manager_minutes} error={errors.general_manager_minutes} onChange={(v) => onChange({ general_manager_minutes: v })} {...r} />
      <NumberField id={`${prefix}-owner`} label="Owner" value={value.owner_minutes} error={errors.owner_minutes} onChange={(v) => onChange({ owner_minutes: v })} {...r} />
    </div>
  );
}

function DepartmentSheet({ property, department, onClose, onSaved }) {
  const [value, setValue] = useState(ladderText(department.override || property.settings));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const errors = fieldErrors(error);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await hygieneApi.put(`settings/escalation/${enc(property.id)}/departments/${enc(department.id)}`, {
        department_head_minutes: toNumber(value.department_head_minutes),
        general_manager_minutes: toNumber(value.general_manager_minutes),
        owner_minutes: toNumber(value.owner_minutes),
      });
      onSaved(data);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet title={`${department.name}: escalation ladder`} onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <p className="hy-muted hy-small" style={{ marginTop: 0 }}>These minutes replace the venue's ladder for this department.</p>
        {error && Object.keys(errors).length === 0 ? <Alert>{errorText(error)}</Alert> : null}
        <LadderFields prefix={`dept-${department.id}`} value={value} errors={errors} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
        <div className="hy-set-inline">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="hy-btn" onClick={onClose}>Close</button>
        </div>
      </form>
    </Sheet>
  );
}

function PropertyForm({ property, onSaved }) {
  const s = property.settings;
  const [value, setValue] = useState({
    reminder_before_minutes: text(s.reminder_before_minutes),
    reminder_after_minutes: text(s.reminder_after_minutes),
    ...ladderText(s),
  });
  const [alertRoles, setAlertRoles] = useState(s.critical_alert_roles);
  const [editing, setEditing] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [removing, setRemoving] = useState("");
  const [removeError, setRemoveError] = useState(null);
  const errors = fieldErrors(error);
  const prefix = `esc-${property.id}`;

  const submit = async (e) => {
    e.preventDefault();
    setSaved(false);
    setBusy(true);
    setError(null);
    try {
      const data = await hygieneApi.put(`settings/escalation/${enc(property.id)}`, {
        reminder_before_minutes: toNumber(value.reminder_before_minutes),
        reminder_after_minutes: toNumber(value.reminder_after_minutes),
        department_head_minutes: toNumber(value.department_head_minutes),
        general_manager_minutes: toNumber(value.general_manager_minutes),
        owner_minutes: toNumber(value.owner_minutes),
        critical_alert_roles: alertRoles,
      });
      onSaved(data);
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const followProperty = async (d) => {
    setRemoving(d.id);
    setRemoveError(null);
    try {
      onSaved(await hygieneApi.del(`settings/escalation/${enc(property.id)}/departments/${enc(d.id)}`));
    } catch (err) {
      setRemoveError(err);
    } finally {
      setRemoving("");
    }
  };

  const department = property.departments.find((d) => d.id === editing);
  // Switched-off departments are not offered; one with its own ladder stays listed.
  const departments = property.departments.filter((d) => d.status === "active" || d.override !== null);

  return (
    <section className="hy-card" aria-label={property.name}>
      <div className="hy-set-head-row" style={{ alignItems: "center", marginBottom: 10 }}>
        <h3 className="hy-set-h3" style={{ margin: 0 }}>{property.name}</h3>
        <span className="hy-muted hy-small">{property.saved ? "Your settings" : "Using the defaults"}</span>
      </div>
      <form noValidate onSubmit={submit}>
        {error && Object.keys(errors).length === 0 ? <Alert>{errorText(error)}</Alert> : null}
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 8px" }}>
          <legend className="hy-set-h4" style={{ margin: "0 0 2px" }}>Reminders to the assignee</legend>
          <p className="hy-muted hy-small" style={{ marginTop: 0 }}>On WhatsApp, with a Continue button.</p>
          <div className="hy-set-form2">
            <NumberField
              id={`${prefix}-before`}
              label={'Minutes before the deadline ("still to do")'}
              value={value.reminder_before_minutes}
              error={errors.reminder_before_minutes}
              onChange={(v) => setValue((x) => ({ ...x, reminder_before_minutes: v }))}
              {...LIMITS.reminderBefore}
            />
            <NumberField
              id={`${prefix}-after`}
              label={'Minutes after the deadline ("now late")'}
              hint="0 = at the deadline."
              value={value.reminder_after_minutes}
              error={errors.reminder_after_minutes}
              onChange={(v) => setValue((x) => ({ ...x, reminder_after_minutes: v }))}
              {...LIMITS.reminderAfter}
            />
          </div>
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 8px" }}>
          <legend className="hy-set-h4" style={{ margin: "0 0 2px" }}>Escalation ladder</legend>
          <p className="hy-muted hy-small" style={{ marginTop: 0 }}>Minutes after the deadline. Each step only while the checklist is not submitted.</p>
          <LadderFields prefix={prefix} value={value} errors={errors} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: "0 0 8px" }}>
          <legend className="hy-set-h4" style={{ margin: "0 0 2px" }}>Critical alerts go at once to</legend>
          {ALERT_ROLES.map(([role, label]) => (
            <label key={role} className="hy-set-toggle">
              <input
                type="checkbox"
                checked={alertRoles.includes(role)}
                onChange={(e) =>
                  setAlertRoles((list) =>
                    e.target.checked ? ALERT_ROLES.map((r) => r[0]).filter((r) => r === role || list.includes(r)) : list.filter((r) => r !== role)
                  )
                }
              />
              <span>{label}</span>
            </label>
          ))}
          {errors.critical_alert_roles ? <div className="hy-field-error">{errors.critical_alert_roles}</div> : null}
        </fieldset>
        <p className="hy-muted hy-small">
          Managers are told in the app, and on WhatsApp when their login is linked to an active staff member in Staff.
        </p>
        <div className="hy-set-inline">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <span role="status" className="hy-small" style={{ color: "var(--hy-green)" }}>{saved && !busy ? "Saved." : ""}</span>
        </div>
      </form>

      {departments.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          <h4 className="hy-set-h4">Departments</h4>
          {removeError ? <Alert>{errorText(removeError)}</Alert> : null}
          <ul className="hy-list">
            {departments.map((d) => (
              <li key={d.id} className="hy-set-item">
                <div className="hy-set-item-main">
                  <div className="hy-set-item-title" style={{ fontSize: 14 }}>
                    {d.name}
                    {d.status !== "active" ? <span className="hy-muted" style={{ fontWeight: 400 }}> · Switched off</span> : null}
                  </div>
                  <div className="hy-set-item-meta">
                    {d.override
                      ? `Own ladder: Department Head ${d.override.department_head_minutes ?? "grace period"}, General Manager ${d.override.general_manager_minutes}, Owner ${d.override.owner_minutes} minutes`
                      : "Follows the venue's ladder"}
                  </div>
                </div>
                <div className="hy-set-item-side">
                  <button type="button" className="hy-btn hy-btn-sm" aria-label={`Edit the ladder of ${d.name}`} onClick={() => setEditing(d.id)}>Edit</button>
                  {d.override ? (
                    <button
                      type="button"
                      className="hy-btn hy-btn-sm"
                      disabled={removing === d.id}
                      aria-label={`${d.name}: follow the venue's ladder`}
                      onClick={() => followProperty(d)}
                    >
                      {removing === d.id ? "Saving…" : "Follow the venue"}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {department ? <DepartmentSheet property={property} department={department} onSaved={onSaved} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}

export default function EscalationSettings({ back, go }) {
  const q = useLoad(() => hygieneApi.get("settings/escalation"), []);
  return (
    <>
      <PageHead
        title="Escalation rules"
        subtitle="Reminders to the person doing the checklist, then who is told while it is still not done. Times count from the checklist's deadline; a checklist is Missed 4 hours after it."
        onBack={back}
        backLabel="Settings"
      />
      <Loaded q={q}>
        {(data) =>
          data.properties.length === 0 ? (
            <Empty title="Add a venue first" action={<button type="button" className="hy-btn" onClick={() => go("properties")}>Venues &amp; areas</button>} />
          ) : (
            data.properties.map((p) => (
              <PropertyForm key={p.id} property={p} onSaved={q.setData} />
            ))
          )
        }
      </Loaded>
    </>
  );
}
