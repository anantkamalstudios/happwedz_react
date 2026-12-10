// Add or edit a staff member (HygieneTrack people/employee-drawer.tsx): three tabs — Basic Info (Full name, WhatsApp
// number, Designation, Employee code, Language, Job title, Properties, Departments, Weekly shifts), Permissions (Gets
// checklists on WhatsApp / Kitchen tablet, Web sign-in, WhatsApp status) and Other Details when editing (Food safety,
// Kitchen tablet PIN, Deactivate / Reactivate, Remove from staff). POST employees, PATCH employees/:id, DELETE employees/:id.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { enc, errText, fieldErrors, LANGUAGE_LABELS, PROBLEMS, ROLE_LABELS, useAction, WEEKDAY_LABELS, WEEKDAY_SHORT, WEEKDAYS } from "../sops/sopShared";
import { Alert, Btn, Initials, Select, Sheet, TextInput, WhatsappBadge } from "../sops/sopUi";
import { WhatsappDetail } from "./Welcome";
import { FoodSafetySection, JobTitleSelect, TabletSection } from "./StaffExtras";

/** The same number rule as the API: Indian numbers may skip +91; others need their + code. */
export function isWhatsappNumber(value) {
  const compact = String(value).trim().replace(/[\s\-().]/g, "");
  if (/^0?[6-9]\d{9}$/.test(compact) || /^91[6-9]\d{9}$/.test(compact)) return true;
  const plus = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
  if (!/^\+[1-9]\d{7,14}$/.test(plus)) return false;
  return !plus.startsWith("+91") || /^\+91[6-9]\d{9}$/.test(plus);
}

function fromEmployee(e, options) {
  if (!e) {
    return {
      full_name: "",
      whatsapp_number: "",
      channel: "whatsapp",
      designation: "",
      language: "en",
      employee_code: "",
      property_ids: options.properties.length === 1 ? [options.properties[0].id] : [],
      department_ids: [],
      roster: {},
      user_id: "",
      role_id: "",
    };
  }
  return {
    full_name: e.full_name,
    whatsapp_number: e.whatsapp_number || "",
    channel: e.channel || "whatsapp",
    designation: e.designation || "",
    language: e.language,
    employee_code: e.employee_code || "",
    property_ids: e.property_ids,
    department_ids: e.department_ids,
    roster: Object.fromEntries(e.roster.map((r) => [r.weekday, r.shift_id])),
    user_id: e.user_id || "",
    role_id: e.role_id || "",
  };
}

const toggle = (list, id, on) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));
const PERMISSION_FIELDS = new Set(["channel", "user_id"]);

export default function EmployeeForm({ employee, options, onClose, onSaved }) {
  const [value, setValue] = useState(() => fromEmployee(employee, options));
  const [problems, setProblems] = useState({});
  const [tab, setTab] = useState("basic");
  const [confirming, setConfirming] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const save = useAction((input) =>
    employee ? hygieneApi.patch(`employees/${enc(employee.id)}`, input) : hygieneApi.post("employees", input)
  );
  const status = useAction((s) => hygieneApi.patch(`employees/${enc(employee.id)}`, { status: s }));
  const remove = useAction(() => hygieneApi.del(`employees/${enc(employee.id)}`));

  const shownProperties = options.properties.filter((p) => p.status === "active" || value.property_ids.includes(p.id));
  const departments = options.departments.filter(
    (d) => value.property_ids.includes(d.property_id) && (d.status === "active" || (employee?.department_ids || []).includes(d.id))
  );
  const shifts = options.shifts.filter((s) => value.property_ids.includes(s.property_id));
  const multi = value.property_ids.length > 1;
  const onlyPropertyChosen = shownProperties.length === 1 && value.property_ids.includes(shownProperties[0]?.id);
  const propertyName = (id) => options.properties.find((p) => p.id === id)?.name || "";
  const users = options.users.filter((u) => u.employee_id === null || u.employee_id === employee?.id);
  const set = (patch) => setValue((v) => ({ ...v, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!value.full_name.trim()) found.full_name = PROBLEMS.required;
    const tablet = value.channel === "tablet";
    if (!value.whatsapp_number.trim()) {
      if (!tablet) found.whatsapp_number = PROBLEMS.required;
    } else if (!isWhatsappNumber(value.whatsapp_number)) found.whatsapp_number = "Enter a valid WhatsApp number.";
    if (value.property_ids.length === 0) found.property_ids = "Choose at least one property.";
    setProblems(found);
    if (Object.keys(found).length > 0) {
      setTab("basic");
      return;
    }
    const input = {
      full_name: value.full_name,
      whatsapp_number: value.whatsapp_number.trim() || null,
      channel: value.channel,
      designation: value.designation.trim() || null,
      language: value.language,
      employee_code: value.employee_code.trim() || null,
      property_ids: value.property_ids,
      department_ids: value.department_ids,
      roster: WEEKDAYS.flatMap((d) => (value.roster[d] ? [{ weekday: d, shift_id: value.roster[d] }] : [])),
      user_id: value.user_id || null,
      role_id: value.role_id || null,
    };
    const r = await save.run(input);
    if (r.ok) onSaved();
    else {
      const keys = Object.keys(fieldErrors(r.error));
      if (keys.length > 0) setTab(keys.every((k) => PERMISSION_FIELDS.has(k)) ? "permissions" : "basic");
    }
  };

  // The week as day pills. One shift: a pill switches it on or off for the day. Several: a ticked day takes the shift used
  // most this week (else the first), and a select per ticked day changes it.
  const counts = new Map();
  for (const id of Object.values(value.roster)) if (id) counts.set(id, (counts.get(id) || 0) + 1);
  const usedMost = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const defaultShift = shifts.find((s) => s.id === usedMost)?.id || shifts[0]?.id || "";
  const shiftLabel = (id) => {
    const s = shifts.find((x) => x.id === id);
    if (!s) return "";
    return `${s.name} ${s.start_time}–${s.end_time}${multi ? ` · ${propertyName(s.property_id)}` : ""}`;
  };
  const workingDays = WEEKDAYS.filter((d) => value.roster[d]);
  const onlyShift = shifts.length === 1 ? shifts[0] : undefined;
  const server = fieldErrors(save.error);
  const errors = { ...server, ...problems };
  const tabs = [
    ["basic", "Basic Info"],
    ["permissions", "Permissions"],
    ...(employee ? [["other", "Other Details"]] : []),
  ];

  return (
    <Sheet
      title={employee ? `Edit ${employee.full_name}` : "Add Employee"}
      subtitle={employee ? "Update employee details" : "Add a new person to your staff"}
      onClose={onClose}
      wide
      footer={
        tab !== "other" ? (
          <>
            <Btn variant="primary" type="submit" form="hy-ppl-emp-form" busy={save.busy}>
              {employee ? "Save Changes" : "Add Employee"}
            </Btn>
            <Btn onClick={onClose}>Cancel</Btn>
          </>
        ) : (
          <Btn onClick={onClose}>Close</Btn>
        )
      }
    >
      <div className="hy-sop-inline" style={{ marginBottom: 10, flexWrap: "nowrap" }}>
        <Initials big name={value.full_name || employee?.full_name || ""} />
        <div className="hy-sop-tabs" role="tablist" aria-label="Employee Details" style={{ flex: 1, marginBottom: 0 }}>
          {tabs.map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={`hy-sop-tab ${tab === k ? "is-active" : ""}`}
              onClick={() => setTab(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <form id="hy-ppl-emp-form" onSubmit={submit} noValidate>
        {save.error ? (
          <Alert>{Object.keys(server).length === 0 ? errText(save.error) : "Some fields need a change. See the messages below."}</Alert>
        ) : null}
        <div hidden={tab !== "basic"}>
          <div className="hy-sop-two">
            <TextInput label="Full Name" autoComplete="off" value={value.full_name} error={errors.full_name} onChange={(e) => set({ full_name: e.target.value })} />
            <TextInput
              label="WhatsApp Number"
              hint={
                value.channel === "tablet"
                  ? "Optional for kitchen tablet staff. With a number, they can still be switched to WhatsApp later."
                  : "Indian numbers can be written without +91; other countries need their + code."
              }
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={value.whatsapp_number}
              error={errors.whatsapp_number}
              onChange={(e) => set({ whatsapp_number: e.target.value })}
            />
            <TextInput
              label="Designation"
              placeholder="e.g. Kitchen Manager"
              value={value.designation}
              error={errors.designation}
              onChange={(e) => set({ designation: e.target.value })}
            />
            <TextInput label="Employee Code" value={value.employee_code} error={errors.employee_code} onChange={(e) => set({ employee_code: e.target.value })} />
          </div>
          <Select
            label="Language"
            hint="The language of this person's WhatsApp messages."
            value={value.language}
            error={errors.language}
            onChange={(e) => set({ language: e.target.value })}
          >
            {Object.entries(LANGUAGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <JobTitleSelect value={value.role_id} onChange={(role_id) => set({ role_id })} error={errors.role_id} />
          {shownProperties.length > 1 || !onlyPropertyChosen ? (
            <fieldset className="hy-sop-fieldset">
              <legend className="hy-sop-legend">Properties</legend>
              {shownProperties.map((p) => (
                <label key={p.id} className="hy-sop-check">
                  <input
                    type="checkbox"
                    checked={value.property_ids.includes(p.id)}
                    onChange={(e) => {
                      const property_ids = toggle(value.property_ids, p.id, e.target.checked);
                      const dropDept = new Set(options.departments.filter((d) => !property_ids.includes(d.property_id)).map((d) => d.id));
                      const dropShift = new Set(options.shifts.filter((s) => !property_ids.includes(s.property_id)).map((s) => s.id));
                      set({
                        property_ids,
                        department_ids: value.department_ids.filter((d) => !dropDept.has(d)),
                        roster: Object.fromEntries(Object.entries(value.roster).filter(([, s]) => !dropShift.has(s))),
                      });
                    }}
                  />
                  {p.name}
                </label>
              ))}
              {errors.property_ids ? <div className="hy-field-error">{errors.property_ids}</div> : null}
            </fieldset>
          ) : null}
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Departments</legend>
            {departments.length === 0 ? <p className="hy-muted hy-small">Choose a property first.</p> : null}
            <div className="hy-sop-two">
              {departments.map((d) => (
                <label key={d.id} className="hy-sop-check">
                  <input
                    type="checkbox"
                    checked={value.department_ids.includes(d.id)}
                    onChange={(e) => set({ department_ids: toggle(value.department_ids, d.id, e.target.checked) })}
                  />
                  <span>
                    {multi ? `${d.name} · ${propertyName(d.property_id)}` : d.name}
                    {d.status !== "active" ? <span className="hy-muted"> · Switched Off</span> : null}
                  </span>
                </label>
              ))}
            </div>
            {errors.department_ids ? <div className="hy-field-error">{errors.department_ids}</div> : null}
          </fieldset>
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Weekly Shifts</legend>
            <p className="hy-sop-hint" style={{ marginTop: 0, marginBottom: 8 }}>
              Which shift this person works on each day of the week.
            </p>
            {shifts.length === 0 ? (
              <p className="hy-muted hy-small">Choose a property first.</p>
            ) : (
              <>
                <div className="hy-sop-pills">
                  {WEEKDAYS.map((d) => {
                    const on = Boolean(value.roster[d]);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        aria-label={WEEKDAY_LABELS[d]}
                        className={`hy-sop-pill ${on ? "is-on" : ""}`}
                        onClick={() => set({ roster: { ...value.roster, [d]: on ? "" : defaultShift } })}
                      >
                        {WEEKDAY_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
                {onlyShift ? (
                  workingDays.length > 0 ? (
                    <p className="hy-muted hy-small" style={{ marginTop: 8 }}>
                      {shiftLabel(onlyShift.id)}
                    </p>
                  ) : null
                ) : (
                  <div className="hy-sop-two" style={{ marginTop: 8 }}>
                    {workingDays.map((d) => (
                      <Select
                        key={d}
                        label={`${WEEKDAY_LABELS[d]} Shift`}
                        value={value.roster[d] || ""}
                        onChange={(e) => set({ roster: { ...value.roster, [d]: e.target.value } })}
                      >
                        <option value="">No Shift</option>
                        {shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {shiftLabel(s.id)}
                          </option>
                        ))}
                      </Select>
                    ))}
                  </div>
                )}
              </>
            )}
            {errors.roster ? <div className="hy-field-error">{errors.roster}</div> : null}
          </fieldset>
        </div>

        <div hidden={tab !== "permissions"}>
          <Select
            label="Gets Checklists On"
            hint="Kitchen tablet: no WhatsApp messages; the person signs in on the property's kitchen tablet with a PIN."
            value={value.channel}
            error={errors.channel}
            onChange={(e) => set({ channel: e.target.value })}
          >
            <option value="whatsapp">WhatsApp</option>
            <option value="tablet">Kitchen Tablet</option>
          </Select>
          <Select
            label="Web Sign-In"
            hint="Only for people who also use the web app (Staff → Managers)."
            value={value.user_id}
            error={errors.user_id}
            onChange={(e) => set({ user_id: e.target.value })}
          >
            <option value="">None</option>
            {users.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.full_name} ({u.email}) · {ROLE_LABELS[u.role] || u.role}
              </option>
            ))}
          </Select>
          {employee ? (
            <div className="hy-ppl-section">
              <p className="hy-sop-legend">WhatsApp</p>
              <WhatsappBadge status={employee.whatsapp_status} />
              <WhatsappDetail employee={employee} />
              <p className="hy-sop-hint">WhatsApp messaging powered by WAPZIO. The status shows what WAPZIO reports.</p>
            </div>
          ) : null}
        </div>
      </form>

      {employee && tab === "other" ? (
        <div>
          <FoodSafetySection employeeId={employee.id} />
          <TabletSection key={employee.id} employee={employee} />
          <section className="hy-ppl-section">
            <h3 className="hy-sop-h3">Status</h3>
            <p className="hy-small">{employee.status === "active" ? "This person is active." : "This person is inactive."}</p>
            {status.error ? <Alert>{errText(status.error)}</Alert> : null}
            {employee.status === "inactive" ? (
              <Btn
                variant="primary"
                busy={status.busy}
                onClick={async () => {
                  const r = await status.run("active");
                  if (r.ok) onSaved();
                }}
              >
                Reactivate
              </Btn>
            ) : confirming ? (
              <div className="hy-sop-confirm">
                <p>Deactivate {employee.full_name}? You can reactivate them at any time.</p>
                <div className="hy-sop-inline">
                  <Btn
                    variant="danger"
                    busy={status.busy}
                    onClick={async () => {
                      const r = await status.run("inactive");
                      if (r.ok) onSaved();
                    }}
                  >
                    Deactivate
                  </Btn>
                  <Btn onClick={() => setConfirming(false)}>Keep</Btn>
                </div>
              </div>
            ) : (
              <Btn onClick={() => setConfirming(true)}>Deactivate</Btn>
            )}
          </section>
          <section className="hy-ppl-section">
            <h3 className="hy-sop-h3">Remove From Staff</h3>
            <p className="hy-muted hy-small">
              Removes this person from your staff for good. They get no more messages, their WhatsApp number can be given to
              someone new, and past checklists and records keep their name.
            </p>
            {remove.error ? <Alert>{errText(remove.error)}</Alert> : null}
            {confirmingRemove ? (
              <div className="hy-sop-confirm">
                <p>Remove {employee.full_name} from your staff? This cannot be undone.</p>
                <div className="hy-sop-inline">
                  <Btn
                    variant="danger"
                    busy={remove.busy}
                    onClick={async () => {
                      const r = await remove.run();
                      if (r.ok) onSaved({ removed: true });
                    }}
                  >
                    Remove
                  </Btn>
                  <Btn
                    onClick={() => {
                      setConfirmingRemove(false);
                      remove.reset();
                    }}
                  >
                    Keep
                  </Btn>
                </div>
              </div>
            ) : (
              <Btn variant="danger" onClick={() => setConfirmingRemove(true)}>
                Remove From Staff
              </Btn>
            )}
          </section>
        </div>
      ) : null}
    </Sheet>
  );
}
