// The schedule form (HygieneTrack schedules/schedule-form.tsx): property, SOP (published, for that property), assign to a
// named employee or whoever is on a shift in a department, how often, start time, deadline (time or duration), grace
// period (default 15), workflow label, active from / to. POST schedules or PUT schedules/:id.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  enc,
  errText,
  fieldErrors,
  FREQUENCIES,
  FREQUENCY_LABELS,
  todayIn,
  useAction,
  WEEKDAY_LABELS,
  WEEKDAYS,
} from "./sopShared";
import { Alert, Btn, Select, Sheet, TextInput } from "./sopUi";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WORKFLOW_LABELS = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", closing: "Closing" };
const FREQUENCY_HINTS = {
  daily: "Every day.",
  selected_weekdays: "Only on the days you tick.",
  shift_based: "On the days the shift is worked (a named employee: only the days they work it).",
  custom_dates: "Only on the dates you add.",
  weekly: "Every week, on the weekday of the Active from date.",
  fortnightly: "Every two weeks, counting from the Active from date.",
  monthly: "Every month, on the day of the month of the Active from date (the last day in shorter months).",
  quarterly: "Every 3 months, on the day of the month of the Active from date (the last day in shorter months).",
  half_yearly: "Every 6 months, on the day of the month of the Active from date (the last day in shorter months).",
  yearly: "Every year, on the date of the Active from date (28 February when there is no 29 February).",
};
const PROBLEM_TEXT = {
  sop: "Choose an SOP.",
  property: "Choose a property.",
  employee: "Choose the employee.",
  department: "Choose the department.",
  shift: "Choose the shift.",
  weekdays: "Choose at least one day.",
  dates: "Add at least one date.",
  time: "Enter a time as HH:MM, for example 08:00.",
  deadlineTime: "Enter the deadline time as HH:MM.",
  minutes: "Enter 1 to 1,440 minutes.",
  grace: "Enter 0 to 240 minutes.",
  date: "Enter a date.",
  activeTo: "Choose a date on or after the start date.",
};

/** The form's own checks (the same rules as the API). */
function scheduleProblems(v) {
  const p = {};
  if (!v.property_id) p.property_id = "property";
  if (!v.sop_id) p.sop_id = "sop";
  if (v.assign_type === "employee" && !v.employee_id) p.employee_id = "employee";
  if (v.assign_type === "department_shift" && !v.assign_department_id) p.assign_department_id = "department";
  if ((v.assign_type === "department_shift" || v.frequency === "shift_based") && !v.shift_id) p.shift_id = "shift";
  if (v.frequency === "selected_weekdays" && v.weekdays.length === 0) p.weekdays = "weekdays";
  if (v.frequency === "custom_dates" && v.custom_dates.length === 0) p.custom_dates = "dates";
  if (!TIME_RE.test(v.start_time)) p.start_time = "time";
  if (v.deadline_type === "time" && !TIME_RE.test(v.deadline_time || "")) p.deadline_time = "deadlineTime";
  if (
    v.deadline_type === "duration" &&
    (v.deadline_minutes == null || !Number.isInteger(v.deadline_minutes) || v.deadline_minutes < 1 || v.deadline_minutes > 1440)
  )
    p.deadline_minutes = "minutes";
  if (!Number.isInteger(v.grace_minutes) || v.grace_minutes < 0 || v.grace_minutes > 240) p.grace_minutes = "grace";
  if (!DATE_RE.test(v.active_from)) p.active_from = "date";
  if (v.active_to && (!DATE_RE.test(v.active_to) || v.active_to < v.active_from)) p.active_to = "activeTo";
  return p;
}

function initial(options, schedule) {
  if (schedule) {
    return {
      sop_id: schedule.sop?.id || "",
      property_id: schedule.property?.id || "",
      assign_type: schedule.assign_type,
      employee_id: schedule.employee?.id || null,
      assign_department_id: schedule.assign_department?.id || null,
      shift_id: schedule.shift?.id || null,
      frequency: schedule.frequency,
      weekdays: schedule.weekdays,
      custom_dates: schedule.custom_dates,
      start_time: schedule.start_time,
      deadline_type: schedule.deadline_type,
      deadline_time: schedule.deadline_time,
      deadline_minutes: schedule.deadline_minutes,
      grace_minutes: schedule.grace_minutes,
      workflow_label: schedule.workflow_label,
      active_from: schedule.active_from,
      active_to: schedule.active_to,
    };
  }
  const property = options.properties.length === 1 ? options.properties[0] : undefined;
  return {
    sop_id: "",
    property_id: property?.id || "",
    assign_type: "employee",
    employee_id: null,
    assign_department_id: null,
    shift_id: null,
    frequency: "daily",
    weekdays: [],
    custom_dates: [],
    start_time: "08:00",
    deadline_type: "duration",
    deadline_time: null,
    deadline_minutes: 30,
    grace_minutes: 15,
    workflow_label: null,
    active_from: todayIn(property?.time_zone || "Asia/Kolkata"),
    active_to: null,
  };
}

/** Only the deadline of the chosen kind goes out. */
function payloadOf(v) {
  return {
    ...v,
    deadline_time: v.deadline_type === "time" ? v.deadline_time : null,
    deadline_minutes: v.deadline_type === "duration" ? v.deadline_minutes : null,
  };
}

function Radios({ legend, name, value, items, onChange, hint }) {
  return (
    <fieldset className="hy-sop-fieldset">
      <legend className="hy-sop-legend">{legend}</legend>
      {items.map(([k, label]) => (
        <label key={k} className="hy-sop-check">
          <input type="radio" name={name} value={k} checked={value === k} onChange={() => onChange(k)} />
          {label}
        </label>
      ))}
      {hint ? <div className="hy-sop-hint">{hint}</div> : null}
    </fieldset>
  );
}

export default function ScheduleForm({ options, schedule, onClose, onSaved }) {
  const [value, setValue] = useState(() => initial(options, schedule));
  const [problems, setProblems] = useState({});
  const [newDate, setNewDate] = useState("");
  const save = useAction((body) =>
    schedule ? hygieneApi.put(`schedules/${enc(schedule.id)}`, body) : hygieneApi.post("schedules", body)
  );

  const set = (patch) => {
    setValue((v) => ({ ...v, ...patch }));
    if (Object.keys(problems).length > 0) {
      const still = scheduleProblems(payloadOf({ ...value, ...patch }));
      setProblems((shown) => Object.fromEntries(Object.entries(shown).filter(([k]) => k in still)));
    }
  };
  const property = options.properties.find((p) => p.id === value.property_id);
  const sops = options.sops.filter((s) => s.property_ids.includes(value.property_id));
  const sop = options.sops.find((s) => s.id === value.sop_id);
  const departments = options.departments.filter(
    (d) => d.property_id === value.property_id && (d.status === "active" || d.id === schedule?.assign_department?.id)
  );
  const shifts = options.shifts.filter((s) => s.property_id === value.property_id);
  const employees = options.employees.filter((e) => e.property_ids.includes(value.property_id));
  const sopDepartment = sop?.department_key ? departments.find((d) => d.default_key === sop.department_key) : undefined;

  const submit = async (e) => {
    e.preventDefault();
    const payload = payloadOf(value);
    const found = Object.fromEntries(Object.entries(scheduleProblems(payload)).map(([k, v]) => [k, PROBLEM_TEXT[v]]));
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    const r = await save.run(payload);
    if (r.ok) onSaved(r.data);
  };

  const errors = { ...fieldErrors(save.error), ...problems };
  const serverOnly = save.error && Object.keys(fieldErrors(save.error)).length === 0;

  return (
    <Sheet
      title={schedule ? "Edit Schedule" : "New Schedule"}
      onClose={onClose}
      footer={
        <>
          <Btn variant="primary" type="submit" form="hy-sop-schedule-form" busy={save.busy}>
            {schedule ? "Save Changes" : "Create Schedule"}
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <form id="hy-sop-schedule-form" noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">
          The SOP goes out on WhatsApp at the start time with a Start button; the person answers item by item.
        </p>
        {Object.keys(problems).length > 0 ? <Alert>Some fields need a change. See the messages below.</Alert> : null}
        {serverOnly ? <Alert>{errText(save.error)}</Alert> : null}
        <Select
          label="Property"
          value={value.property_id}
          error={errors.property_id}
          hint={property ? `Times are the property's local time (${property.time_zone}).` : undefined}
          onChange={(e) => {
            const p = options.properties.find((x) => x.id === e.target.value);
            set({
              property_id: e.target.value,
              sop_id: "",
              employee_id: null,
              assign_department_id: null,
              shift_id: null,
              ...(schedule ? {} : { active_from: todayIn(p?.time_zone || "Asia/Kolkata") }),
            });
          }}
        >
          <option value="">Choose A Property</option>
          {options.properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select
          label="SOP"
          value={value.sop_id}
          error={errors.sop_id}
          hint="Published SOPs that apply to this property."
          disabled={!value.property_id}
          onChange={(e) => {
            const next = options.sops.find((s) => s.id === e.target.value);
            const dept = next?.department_key ? departments.find((d) => d.default_key === next.department_key) : undefined;
            set({
              sop_id: e.target.value,
              ...(value.assign_type === "department_shift" && dept ? { assign_department_id: dept.id } : {}),
              ...(next?.expected_minutes && value.deadline_type === "duration" && !schedule ? { deadline_minutes: next.expected_minutes } : {}),
            });
          }}
        >
          <option value="">Choose An SOP</option>
          {sops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Radios
          legend="Assign To"
          name="hy-sop-assign"
          value={value.assign_type}
          items={[
            ["employee", "A Named Employee"],
            ["department_shift", "Whoever is on a shift in a department"],
          ]}
          hint={
            value.assign_type === "department_shift"
              ? 'Everyone rostered on that shift that day gets the checklist. If nobody is, the run is "Not assigned" and the Department Head is told.'
              : undefined
          }
          onChange={(k) =>
            set({
              assign_type: k,
              ...(k === "department_shift" ? { assign_department_id: value.assign_department_id || sopDepartment?.id || null } : {}),
            })
          }
        />
        {value.assign_type === "employee" ? (
          <Select
            label="Employee"
            value={value.employee_id || ""}
            error={errors.employee_id}
            disabled={!value.property_id}
            onChange={(e) => set({ employee_id: e.target.value || null })}
          >
            <option value="">Choose An Employee</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.full_name}
              </option>
            ))}
          </Select>
        ) : (
          <Select
            label="Department"
            value={value.assign_department_id || ""}
            error={errors.assign_department_id}
            disabled={!value.property_id}
            onChange={(e) => set({ assign_department_id: e.target.value || null })}
          >
            <option value="">Choose A Department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.status === "active" ? d.name : `${d.name} · Switched Off`}
              </option>
            ))}
          </Select>
        )}
        <Select
          label="How Often"
          value={value.frequency}
          hint={FREQUENCY_HINTS[value.frequency]}
          onChange={(e) => set({ frequency: e.target.value })}
        >
          {FREQUENCIES.map((k) => (
            <option key={k} value={k}>
              {FREQUENCY_LABELS[k]}
            </option>
          ))}
        </Select>
        {value.assign_type === "department_shift" || value.frequency === "shift_based" ? (
          <Select
            label="Shift"
            value={value.shift_id || ""}
            error={errors.shift_id}
            disabled={!value.property_id}
            onChange={(e) => {
              const s = shifts.find((x) => x.id === e.target.value);
              set({ shift_id: e.target.value || null, ...(s && !schedule ? { start_time: s.start_time } : {}) });
            }}
          >
            <option value="">Choose A Shift</option>
            {shifts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.start_time}–{s.end_time})
              </option>
            ))}
          </Select>
        ) : null}
        {value.frequency === "selected_weekdays" ? (
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Days</legend>
            <div className="hy-sop-two">
              {WEEKDAYS.map((d) => (
                <label key={d} className="hy-sop-check">
                  <input
                    type="checkbox"
                    checked={value.weekdays.includes(d)}
                    onChange={(e) =>
                      set({
                        weekdays: e.target.checked ? [...value.weekdays, d].sort() : value.weekdays.filter((x) => x !== d),
                      })
                    }
                  />
                  {WEEKDAY_LABELS[d]}
                </label>
              ))}
            </div>
            {errors.weekdays ? <div className="hy-field-error">{errors.weekdays}</div> : null}
          </fieldset>
        ) : null}
        {value.frequency === "custom_dates" ? (
          <div className="hy-field">
            <div className="hy-sop-inline" style={{ alignItems: "flex-end" }}>
              <TextInput type="date" label="Date To Add" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="hy-sop-grow" />
              <Btn
                disabled={!newDate}
                style={{ marginBottom: 12 }}
                onClick={() => {
                  if (newDate && !value.custom_dates.includes(newDate)) set({ custom_dates: [...value.custom_dates, newDate].sort() });
                  setNewDate("");
                }}
              >
                Add Date
              </Btn>
            </div>
            {errors.custom_dates ? <div className="hy-field-error">{errors.custom_dates}</div> : null}
            {value.custom_dates.length === 0 ? (
              <p className="hy-muted hy-small">No dates added yet.</p>
            ) : (
              <div className="hy-sop-inline" aria-label="Dates">
                {value.custom_dates.map((d) => (
                  <span key={d} className="hy-badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {d}
                    <button
                      type="button"
                      className="hy-link"
                      aria-label={`Remove ${d}`}
                      onClick={() => set({ custom_dates: value.custom_dates.filter((x) => x !== d) })}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : null}
        <TextInput
          type="time"
          label="Start Time"
          hint="The WhatsApp message with Start goes out at this time."
          value={value.start_time}
          error={errors.start_time}
          onChange={(e) => set({ start_time: e.target.value })}
        />
        <Radios
          legend="Deadline"
          name="hy-sop-deadline"
          value={value.deadline_type}
          items={[
            ["time", "By A Time"],
            ["duration", "Within A Number Of Minutes"],
          ]}
          onChange={(k) =>
            set({
              deadline_type: k,
              ...(k === "time" && !value.deadline_time ? { deadline_time: "09:00" } : {}),
              ...(k === "duration" && !value.deadline_minutes ? { deadline_minutes: 30 } : {}),
            })
          }
        />
        {value.deadline_type === "time" ? (
          <TextInput
            type="time"
            label="Deadline Time"
            hint="A time at or before the start time means the next day."
            value={value.deadline_time || ""}
            error={errors.deadline_time}
            onChange={(e) => set({ deadline_time: e.target.value || null })}
          />
        ) : (
          <TextInput
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            label="Minutes To Finish"
            value={value.deadline_minutes ?? ""}
            error={errors.deadline_minutes}
            onChange={(e) => set({ deadline_minutes: e.target.value === "" ? null : Number(e.target.value) })}
          />
        )}
        <TextInput
          type="number"
          inputMode="numeric"
          min={0}
          max={240}
          label="Grace Period (Minutes)"
          hint="Extra time after the deadline before the Department Head is told (default 15)."
          value={Number.isNaN(value.grace_minutes) ? "" : value.grace_minutes}
          error={errors.grace_minutes}
          onChange={(e) => set({ grace_minutes: e.target.value === "" ? Number.NaN : Number(e.target.value) })}
        />
        <Select label="Workflow Label" value={value.workflow_label || ""} onChange={(e) => set({ workflow_label: e.target.value || null })}>
          <option value="">No Label</option>
          {Object.entries(WORKFLOW_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <div className="hy-sop-two">
          <TextInput type="date" label="Active From" value={value.active_from} error={errors.active_from} onChange={(e) => set({ active_from: e.target.value })} />
          <TextInput
            type="date"
            label="Active To"
            hint="Leave empty to keep it running."
            value={value.active_to || ""}
            error={errors.active_to}
            onChange={(e) => set({ active_to: e.target.value || null })}
          />
        </div>
      </form>
    </Sheet>
  );
}

export { WORKFLOW_LABELS, DATE_RE, TIME_RE };
