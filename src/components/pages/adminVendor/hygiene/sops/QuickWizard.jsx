// Quick SOP (HygieneTrack sops/quick-wizard.tsx): Details (SOP name; the property only when there are several; start and
// end date & time; Set as recurring + Frequency) → Add Steps (tasks with their person) → Add / Edit Task (Task name,
// Description, Assign to, References, Validation) → "Create SOP", which creates, publishes and schedules the SOP and
// opens Today. Without references it is one request (POST sops/quick); with references the SOP is saved as a draft,
// the files are added, then it is published and scheduled (a retry continues where it stopped).
// ?starter=front_desk_opening|room_ready|staff_duty fills in the name and the tasks.
import React, { useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  blankItem,
  enc,
  errText,
  fieldErrors,
  FREQUENCY_LABELS,
  LIMITS,
  newKey,
  QUICK_FREQUENCIES,
  REFERENCE_ACCEPT,
  REFERENCE_ICONS,
  REFERENCE_LABELS,
  REFERENCE_LIMITS,
  todayIn,
  toItemInput,
  useLoad,
} from "./sopShared";
import { Alert, BackLink, Btn, Check, ErrorBox, Loading, Select, TextArea, TextInput } from "./sopUi";

const MB = 1024 * 1024;
const FILE_LIMITS = { photo: 16 * MB, video: 16 * MB, audio: 16 * MB, file: 25 * MB };
const ITEM_BYTES = 32 * MB;
const VALIDATIONS = ["photo", "video", "geo_tag", "geo_fence", "text", "file"];
const VALIDATION_LABELS = { photo: "Photo", video: "Video", geo_tag: "Geo Tag", geo_fence: "Geo-Fence", text: "Text", file: "File" };
const FILE_KINDS = ["photo", "video", "audio", "file"];

const STARTERS = [
  {
    key: "front_desk_opening",
    name: "Front Desk Opening Checklist",
    steps: [
      { text: "Take handover from night shift", help: "Type rooms occupied, arrivals today and departures today.", proof: ["text"] },
      { text: "Count the cash float", help: null, proof: [] },
      { text: "Switch on the billing system and card machine", help: null, proof: [] },
      { text: "Read today's arrival list", help: null, proof: [] },
    ],
  },
  {
    key: "room_ready",
    name: "Room Ready Checklist",
    steps: [
      { text: "Change the bed linen and make the bed", help: null, proof: ["photo"] },
      { text: "Clean the bathroom and refill toiletries", help: null, proof: ["photo"] },
      { text: "Check the AC, lights and TV work", help: null, proof: [] },
      { text: "Refill drinking water, tea and coffee", help: null, proof: [] },
    ],
  },
  {
    key: "staff_duty",
    name: "Staff Duty Checklist",
    steps: [
      { text: "Report on time in clean uniform", help: null, proof: ["photo"] },
      { text: "Read today's duty plan", help: null, proof: [] },
      { text: "Check your work area is clean and ready", help: null, proof: [] },
      { text: "Hand over open work before you leave", help: "Type what is still open, if anything.", proof: ["text"] },
    ],
  },
];

/** A task: Done / Not done, "Done" expected ("Not done" fails the step). */
function taskItem(text, help, proof) {
  return {
    ...blankItem("done_not_done", newKey()),
    expected_answer: "done",
    text: { en: text, hi: null, mr: null },
    help: { en: help, hi: null, mr: null },
    proof_requirements: proof,
  };
}

function windowMinutes(d) {
  return (Date.parse(`${d.end_date}T${d.end_time}:00Z`) - Date.parse(`${d.start_date}T${d.start_time}:00Z`)) / 60000;
}

function TaskForm({ initial, isNew, people, onBack, onSave }) {
  const [item, setItem] = useState(initial.item);
  const [refs, setRefs] = useState(initial.refs);
  const [note, setNote] = useState(null);
  const [problems, setProblems] = useState({});
  const [refProblem, setRefProblem] = useState(null);
  const inputs = useRef({});
  const proof = item.proof_requirements || [];
  const totalBytes = refs.reduce((sum, r) => sum + (r.file?.size || 0), 0);

  const addFiles = (kind, files) => {
    if (!files) return;
    const next = [...refs];
    let bytes = totalBytes;
    for (const file of [...files]) {
      if (next.length >= REFERENCE_LIMITS.perItem) return setRefProblem(`You can add up to ${REFERENCE_LIMITS.perItem} files.`);
      if (file.size > FILE_LIMITS[kind]) return setRefProblem(`${file.name} is larger than ${FILE_LIMITS[kind] / MB} MB.`);
      if (bytes + file.size > ITEM_BYTES) return setRefProblem("All the files together can be up to 32 MB.");
      bytes += file.size;
      next.push({ id: newKey(), kind, file, note: null });
      setRefs([...next]);
    }
    setRefProblem(null);
    return undefined;
  };

  const save = (e) => {
    e.preventDefault();
    const found = {};
    const name = item.text.en.trim();
    if (!name) found.text = "Enter the task name.";
    else if (name.length > LIMITS.text) found.text = `Use at most ${LIMITS.text} characters.`;
    if ((item.help.en || "").trim().length > LIMITS.help) found.help = `Use at most ${LIMITS.help} characters.`;
    if (!item.assignee_employee_id) found.assignee = "Choose who does this task.";
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    onSave({ item, refs });
  };

  return (
    <div>
      <BackLink onClick={onBack}>Back</BackLink>
      <h2 className="hy-sop-title">{isNew ? "Add Task" : "Edit Task"}</h2>
      <form className="hy-card" noValidate onSubmit={save}>
        <TextInput
          label="Task Name *"
          maxLength={LIMITS.text}
          value={item.text.en}
          error={problems.text}
          onChange={(e) => setItem({ ...item, text: { ...item.text, en: e.target.value } })}
        />
        <TextArea
          label="Description"
          rows={3}
          maxLength={LIMITS.help}
          placeholder="What does the person need to do?"
          value={item.help.en || ""}
          error={problems.help}
          onChange={(e) => setItem({ ...item, help: { ...item.help, en: e.target.value } })}
        />
        <Select
          label="Assign To *"
          value={item.assignee_employee_id || ""}
          error={problems.assignee}
          onChange={(e) => setItem({ ...item, assignee_employee_id: e.target.value || null })}
        >
          <option value="">Select Assignee</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </Select>
        {people.length === 0 ? <p className="hy-muted hy-small">No one works at this property yet. Add people in Staff.</p> : null}

        <h3 className="hy-sop-h3" style={{ marginTop: 12 }}>
          Add References
        </h3>
        <div className="hy-sop-tiles">
          {["photo", "video", "audio", "note", "file"].map((kind) => (
            <button
              key={kind}
              type="button"
              className="hy-sop-tile"
              onClick={() => (kind === "note" ? setNote(note === null ? "" : null) : inputs.current[kind]?.click())}
            >
              <span aria-hidden="true" style={{ fontSize: 20 }}>
                {REFERENCE_ICONS[kind]}
              </span>
              {REFERENCE_LABELS[kind]}
            </button>
          ))}
        </div>
        {FILE_KINDS.map((kind) => (
          <input
            key={kind}
            ref={(el) => {
              inputs.current[kind] = el;
            }}
            type="file"
            multiple
            accept={REFERENCE_ACCEPT[kind]}
            hidden
            onChange={(e) => {
              addFiles(kind, e.target.files);
              e.target.value = "";
            }}
          />
        ))}
        {note !== null ? (
          <div style={{ marginTop: 10 }}>
            <TextArea label="Note" rows={3} maxLength={REFERENCE_LIMITS.note} value={note} onChange={(e) => setNote(e.target.value)} />
            <Btn
              small
              disabled={!note.trim()}
              onClick={() => {
                if (refs.length >= REFERENCE_LIMITS.perItem) {
                  setRefProblem(`You can add up to ${REFERENCE_LIMITS.perItem} files.`);
                  return;
                }
                setRefs([...refs, { id: newKey(), kind: "note", file: null, note: note.trim() }]);
                setNote(null);
                setRefProblem(null);
              }}
            >
              Add note
            </Btn>
          </div>
        ) : null}
        {refProblem ? <Alert>{refProblem}</Alert> : null}
        {refs.length > 0 ? (
          <ul className="hy-sop-list">
            {refs.map((r) => {
              const label = r.file ? r.file.name : r.note || "";
              return (
                <li key={r.id} style={{ alignItems: "center", flexWrap: "nowrap" }}>
                  <span aria-hidden="true">{REFERENCE_ICONS[r.kind]}</span>
                  <span className="hy-small" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {label}
                  </span>
                  {r.file ? <span className="hy-muted" style={{ fontSize: 12 }}>{(r.file.size / MB).toFixed(1)} MB</span> : null}
                  <Btn small variant="ghost" aria-label={`Remove ${label}`} onClick={() => setRefs(refs.filter((x) => x.id !== r.id))}>
                    Remove
                  </Btn>
                </li>
              );
            })}
          </ul>
        ) : null}
        <p className="hy-sop-hint">
          You can add up to {REFERENCE_LIMITS.perItem} files. Photos, videos and audio can be up to 16 MB each, other files up to
          25 MB, and all together up to 32 MB.
        </p>

        <h3 className="hy-sop-h3" style={{ marginTop: 12 }}>
          Validation
        </h3>
        <div className="hy-sop-pills" style={{ marginBottom: 14 }}>
          {VALIDATIONS.map((kind) => {
            const on = proof.includes(kind);
            return (
              <button
                key={kind}
                type="button"
                aria-pressed={on}
                className={`hy-sop-pill ${on ? "is-on" : ""}`}
                onClick={() => {
                  const s = new Set(proof);
                  if (on) s.delete(kind);
                  else s.add(kind);
                  setItem({ ...item, proof_requirements: VALIDATIONS.filter((k) => s.has(k)) });
                }}
              >
                {on ? "✓ " : ""}
                {VALIDATION_LABELS[kind]}
              </button>
            );
          })}
        </div>
        <Btn variant="primary" type="submit" className="hy-sop-full">
          {isNew ? "Add Task" : "Save Task"}
        </Btn>
      </form>
    </div>
  );
}

export default function QuickWizard({ go, starter }) {
  const sopOptions = useLoad(() => hygieneApi.get("sops/options"), "sop-options");
  const scheduleOptions = useLoad(() => hygieneApi.get("schedules/options"), "schedule-options");
  const picked = STARTERS.find((s) => s.key === starter) || null;
  const [step, setStep] = useState("details");
  const [details, setDetails] = useState(null);
  const [tasks, setTasks] = useState(() => (picked?.steps || []).map((s) => ({ item: taskItem(s.text, s.help, s.proof), refs: [] })));
  const [editing, setEditing] = useState(null);
  const [tried, setTried] = useState(false);
  const [server, setServer] = useState({});
  const [taskProblems, setTaskProblems] = useState({});
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  const back = <BackLink onClick={() => go("sops")}>SOPs</BackLink>;
  if ((sopOptions.loading && !sopOptions.data) || (scheduleOptions.loading && !scheduleOptions.data)) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (sopOptions.error || scheduleOptions.error || !sopOptions.data || !scheduleOptions.data) {
    return (
      <>
        {back}
        <ErrorBox
          error={sopOptions.error || scheduleOptions.error}
          onRetry={() => {
            sopOptions.reload();
            scheduleOptions.reload();
          }}
        />
      </>
    );
  }
  const opts = scheduleOptions.data;
  const properties = opts.properties.filter((p) => sopOptions.data.manage.some((m) => m.property_id === p.id));
  const first = properties[0];
  if (!first) {
    return (
      <>
        {back}
        <h2 className="hy-sop-title">New SOP</h2>
        <div className="hy-card hy-center">
          <p className="hy-muted">Add a property first.</p>
          <Btn variant="primary" onClick={() => go("properties")}>
            Go To Venues &amp; Areas
          </Btn>
        </div>
      </>
    );
  }
  const zone = first.time_zone;
  const value = details || {
    name: picked?.name || "",
    property_id: first.id,
    start_date: todayIn(zone),
    start_time: "08:00",
    end_date: todayIn(zone),
    end_time: "10:00",
    recurring: true,
    frequency: "daily",
  };
  const set = (patch) => setDetails({ ...value, ...patch });
  const teamName = (ids) =>
    opts.departments.find((d) => ids.includes(d.id) && d.property_id === value.property_id && d.status === "active")?.name;
  const people = opts.employees
    .filter((e) => e.property_ids.includes(value.property_id))
    .map((e) => {
      const team = teamName(e.department_ids);
      return { id: e.id, label: team ? `${e.full_name} · ${team}` : e.full_name };
    });
  const nameOf = (id) => opts.employees.find((e) => e.id === id)?.full_name || null;
  const minutes = windowMinutes(value);
  const detailProblems = {};
  if (!value.name.trim()) detailProblems.name = "Enter the SOP name.";
  if (!(minutes > 0)) detailProblems.end_time = "Choose an end after the start.";
  else if (minutes > 1440) detailProblems.end_date = "The end must be within 24 hours of the start.";
  const shown = (field) => server[field] || server[`schedule.${field}`] || (tried ? detailProblems[field] : undefined);

  const finish = () => go("today");

  const scheduleBody = (employeeId) => ({
    start_date: value.start_date,
    start_time: value.start_time,
    end_date: value.end_date,
    end_time: value.end_time,
    recurring: value.recurring,
    frequency: value.recurring ? value.frequency : null,
    employee_id: employeeId,
  });

  const createWithReferences = async (employeeId) => {
    let state = progress;
    if (!state) {
      const detail = await hygieneApi.post("sops", {
        name: value.name.trim(),
        department_key: null,
        description: null,
        property_ids: [value.property_id],
        expected_minutes: null,
        requires_verification: false,
        items: tasks.map((task, i) => toItemInput({ ...task.item, position: i + 1 })),
      });
      state = { sopId: detail.sop.id, versionId: detail.working?.id || "", sent: [], published: false };
      setProgress(state);
    }
    const base = `sops/${enc(state.sopId)}`;
    for (const task of tasks) {
      for (const ref of task.refs) {
        if (state.sent.includes(ref.id)) continue;
        const q = new URLSearchParams({ kind: ref.kind });
        if (ref.file?.name) q.set("name", ref.file.name.slice(0, 200));
        const path = `${base}/versions/${enc(state.versionId)}/items/${enc(task.item.key)}/references?${q.toString()}`;
        if (ref.file) await hygieneApi.upload(path, ref.file);
        else await hygieneApi.post(path, { note_text: ref.note || "" });
        state = { ...state, sent: [...state.sent, ref.id] };
        setProgress(state);
      }
    }
    if (!state.published) {
      await hygieneApi.post(`${base}/publish`, {});
      state = { ...state, published: true };
      setProgress(state);
    }
    const s = scheduleBody(employeeId);
    await hygieneApi.post("schedules", {
      sop_id: state.sopId,
      property_id: value.property_id,
      assign_type: "employee",
      employee_id: employeeId,
      assign_department_id: null,
      shift_id: null,
      frequency: s.recurring && s.frequency ? s.frequency : "custom_dates",
      weekdays: [],
      custom_dates: s.recurring ? [] : [s.start_date],
      start_time: s.start_time,
      deadline_type: "time",
      deadline_time: s.end_time,
      deadline_minutes: null,
      grace_minutes: 15,
      workflow_label: null,
      active_from: s.start_date,
      active_to: null,
    });
  };

  const submit = async () => {
    if (tasks.length === 0) {
      setServer({ items: "Add at least one task." });
      return;
    }
    const missing = {};
    tasks.forEach((task, i) => {
      if (!task.item.assignee_employee_id) missing[i] = "Choose who does this task.";
    });
    setTaskProblems(missing);
    if (Object.keys(missing).length > 0) return;
    const employeeId = tasks[0]?.item.assignee_employee_id || "";
    setServer({});
    setFailure(null);
    setBusy(true);
    try {
      if (tasks.some((task) => task.refs.length > 0)) {
        await createWithReferences(employeeId);
      } else {
        const s = scheduleBody(employeeId);
        await hygieneApi.post("sops/quick", {
          template: null,
          name: value.name.trim(),
          department_key: null,
          property_id: value.property_id,
          items: tasks.map((task, i) => toItemInput({ ...task.item, position: i + 1 })),
          schedule: {
            assign_type: "employee",
            employee_id: employeeId,
            assign_department_id: null,
            shift_id: null,
            start_date: s.start_date,
            start_time: s.start_time,
            end_date: s.end_date,
            end_time: s.end_time,
            recurring: s.recurring,
            frequency: s.frequency,
          },
        });
      }
      finish();
    } catch (error) {
      setFailure(error);
      const fields = fieldErrors(error);
      setServer(fields);
      if (Object.keys(fields).some((f) => f === "name" || f.startsWith("schedule."))) setStep("details");
    } finally {
      setBusy(false);
    }
  };

  const formError = failure == null ? null : Object.keys(fieldErrors(failure)).length > 0 ? "Please fix the marked fields." : errText(failure);

  if (editing) {
    return (
      <TaskForm
        initial={editing.task}
        isNew={editing.isNew}
        people={people}
        onBack={() => setEditing(null)}
        onSave={(task) => {
          setTasks((list) => {
            const copy = [...list];
            if (editing.isNew) copy.push(task);
            else copy[editing.index] = task;
            return copy;
          });
          setTaskProblems({});
          setServer({});
          setEditing(null);
        }}
      />
    );
  }

  if (step === "details") {
    return (
      <div>
        {back}
        <h2 className="hy-sop-title">New SOP</h2>
        <form
          className="hy-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (Object.keys(detailProblems).length === 0) setStep("items");
          }}
        >
          {formError ? <Alert>{formError}</Alert> : null}
          <h3 className="hy-sop-h3">Details</h3>
          <TextInput label="SOP Name" value={value.name} maxLength={120} error={shown("name")} onChange={(e) => set({ name: e.target.value })} />
          {properties.length > 1 ? (
            <Select
              label="Property"
              value={value.property_id}
              error={shown("property_id")}
              onChange={(e) => {
                const p = properties.find((x) => x.id === e.target.value);
                set({ property_id: e.target.value, ...(p ? { start_date: todayIn(p.time_zone), end_date: todayIn(p.time_zone) } : {}) });
                setTasks((list) => list.map((task) => ({ ...task, item: { ...task.item, assignee_employee_id: null } })));
              }}
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          ) : null}
          <h3 className="hy-sop-h3">Start Date &amp; Time</h3>
          <div className="hy-sop-two">
            <TextInput
              type="date"
              label="Start Date"
              value={value.start_date}
              error={shown("start_date")}
              onChange={(e) => set({ start_date: e.target.value, ...(value.end_date < e.target.value ? { end_date: e.target.value } : {}) })}
            />
            <TextInput type="time" label="Start Time" value={value.start_time} error={shown("start_time")} onChange={(e) => set({ start_time: e.target.value })} />
          </div>
          <h3 className="hy-sop-h3">End Date &amp; Time</h3>
          <div className="hy-sop-two">
            <TextInput type="date" label="End Date" value={value.end_date} error={shown("end_date")} onChange={(e) => set({ end_date: e.target.value })} />
            <TextInput type="time" label="End Time" value={value.end_time} error={shown("end_time")} onChange={(e) => set({ end_time: e.target.value })} />
          </div>
          <Check
            label="Set As Recurring"
            hint="On: it repeats from the start date. Off: it runs once, on the start date."
            checked={value.recurring}
            onChange={(on) => set({ recurring: on })}
          />
          {value.recurring ? (
            <Select label="Frequency" value={value.frequency} error={shown("frequency")} onChange={(e) => set({ frequency: e.target.value })}>
              {QUICK_FREQUENCIES.map((f) => (
                <option key={f} value={f}>
                  {FREQUENCY_LABELS[f]}
                </option>
              ))}
            </Select>
          ) : null}
          <Btn variant="primary" type="submit">
            Add Steps
          </Btn>
        </form>
      </div>
    );
  }

  return (
    <div>
      <BackLink onClick={() => setStep("details")}>Back To Details</BackLink>
      <h2 className="hy-sop-title">New SOP</h2>
      <section className="hy-card">
        {formError ? <Alert>{formError}</Alert> : null}
        <h3 className="hy-sop-h2">
          {tasks.length} {tasks.length === 1 ? "Step Added" : "Steps Added"}
        </h3>
        <button
          type="button"
          className="hy-sop-tile"
          style={{ width: "100%", flexDirection: "row", marginBottom: 12 }}
          onClick={() => setEditing({ index: tasks.length, task: { item: taskItem("", null, []), refs: [] }, isNew: true })}
        >
          + Add Task
        </button>
        {server.items ? <Alert>{server.items}</Alert> : null}
        {tasks.length === 0 ? (
          <p className="hy-muted hy-small">No tasks yet. Press + Add Task.</p>
        ) : (
          <ol className="hy-sop-items" aria-label="Tasks">
            {tasks.map((task, i) => {
              const text = task.item.text.en || "—";
              const who = nameOf(task.item.assignee_employee_id);
              const bad = taskProblems[i] || Object.entries(server).find(([k]) => k.startsWith(`items.${i}.`))?.[1];
              return (
                <li key={task.item.key} className={bad ? "is-bad" : ""} style={{ alignItems: "center" }}>
                  <div className="hy-sop-inline" style={{ flex: "1 1 200px", flexWrap: "nowrap", alignItems: "flex-start" }}>
                    <span className="hy-sop-num">{i + 1}</span>
                    <div style={{ minWidth: 0 }}>
                      <p className="hy-sop-item-title">{text}</p>
                      <p className="hy-muted hy-small" style={{ margin: 0 }}>
                        {who || "Not Yet Assigned"}
                      </p>
                      {bad ? <div className="hy-field-error">{bad}</div> : null}
                    </div>
                  </div>
                  <div className="hy-sop-row-actions">
                    <Btn small aria-label={`Edit task ${i + 1}: ${text}`} onClick={() => setEditing({ index: i, task, isNew: false })}>
                      Edit
                    </Btn>
                    <Btn
                      small
                      aria-label={`Delete task ${i + 1}: ${text}`}
                      onClick={() => {
                        setTasks(tasks.filter((_, j) => j !== i));
                        setTaskProblems({});
                      }}
                    >
                      Delete
                    </Btn>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div style={{ marginTop: 14 }}>
          <Btn variant="primary" busy={busy} onClick={submit}>
            Create SOP
          </Btn>
        </div>
      </section>
    </div>
  );
}
