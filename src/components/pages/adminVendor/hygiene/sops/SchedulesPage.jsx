// Schedules (HygieneTrack schedules/schedules-screen.tsx): the list (filters property, status), New / Edit, Pause /
// Resume and "Holidays and changes" (skip or move a date). GET schedules/options, GET schedules, POST schedules/:id/pause
// | resume, PUT schedules/:id/overrides.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import ScheduleForm, { DATE_RE, TIME_RE, WORKFLOW_LABELS } from "./ScheduleForm";
import {
  dateTimeText,
  enc,
  errText,
  FREQUENCY_LABELS,
  plural,
  useAction,
  useLoad,
  WEEKDAY_LABELS,
  WHATSAPP_STATUS_LABELS,
} from "./sopShared";
import { Alert, Badge, Btn, Empty, ErrorBox, Loading, Select, Sheet, TextInput } from "./sopUi";

function OverridesSheet({ schedule, onClose, onSaved }) {
  const [rows, setRows] = useState(schedule.overrides);
  const [problem, setProblem] = useState(null);
  const save = useAction((overrides) => hygieneApi.put(`schedules/${enc(schedule.id)}/overrides`, { overrides }));
  const update = (i, patch) => setRows((list) => list.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const submit = async (e) => {
    e.preventDefault();
    if (rows.some((r) => !DATE_RE.test(r.date))) return setProblem("Enter a date.");
    if (rows.some((r) => r.action === "move" && !DATE_RE.test(r.move_to_date || ""))) return setProblem("Choose the new date.");
    if (new Set(rows.map((r) => r.date)).size !== rows.length) return setProblem("Each date can have one change only.");
    if (rows.some((r) => r.move_to_time && !TIME_RE.test(r.move_to_time))) return setProblem("Choose the new date.");
    setProblem(null);
    const r = await save.run(rows);
    if (r.ok) onSaved();
    return undefined;
  };

  return (
    <Sheet
      title={`Holidays And Changes For ${schedule.sop?.name || ""}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="primary" type="submit" form="hy-sop-ov-form" busy={save.busy}>
            Save Changes
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <form id="hy-sop-ov-form" noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">Skip the run of a date (for example a holiday), or move it to another date or start time.</p>
        {problem ? <Alert>{problem}</Alert> : null}
        {save.error ? <Alert>{errText(save.error)}</Alert> : null}
        {rows.length === 0 ? <p className="hy-muted hy-small">No dates changed.</p> : null}
        {rows.map((r, i) => (
          <div key={i} className="hy-sop-box">
            <TextInput type="date" label="Date" value={r.date} onChange={(e) => update(i, { date: e.target.value })} />
            <Select label="Change" value={r.action} onChange={(e) => update(i, { action: e.target.value })}>
              <option value="skip">Skip This Date</option>
              <option value="move">Move To Another Date</option>
            </Select>
            {r.action === "move" ? (
              <div className="hy-sop-two">
                <TextInput type="date" label="New Date" value={r.move_to_date || ""} onChange={(e) => update(i, { move_to_date: e.target.value || null })} />
                <TextInput
                  type="time"
                  label="New Start Time"
                  hint="Empty: the usual start time."
                  value={r.move_to_time || ""}
                  onChange={(e) => update(i, { move_to_time: e.target.value || null })}
                />
              </div>
            ) : null}
            <TextInput label="Note (optional)" maxLength={200} value={r.note || ""} onChange={(e) => update(i, { note: e.target.value || null })} />
            <Btn small aria-label={`Remove the change for ${r.date || i + 1}`} onClick={() => setRows((list) => list.filter((_, j) => j !== i))}>
              Remove
            </Btn>
          </div>
        ))}
        <Btn
          small
          onClick={() =>
            setRows((list) => [...list, { date: schedule.today, action: "skip", move_to_date: null, move_to_time: null, note: null }])
          }
        >
          Add A Date
        </Btn>
      </form>
    </Sheet>
  );
}

function ScheduleRow({ schedule, onEdit, onOverrides, onChanged }) {
  const setStatus = useAction(({ id, status }) => hygieneApi.post(`schedules/${enc(id)}/${status === "paused" ? "pause" : "resume"}`, {}));
  const name = schedule.sop?.name || "";
  const zone = schedule.property?.time_zone || "Asia/Kolkata";
  const who =
    schedule.assign_type === "employee"
      ? `To ${schedule.employee?.full_name || ""}`
      : `${schedule.assign_department?.name || ""} · whoever is on the ${schedule.shift?.name || ""} shift`;
  const when = [
    FREQUENCY_LABELS[schedule.frequency],
    schedule.frequency === "selected_weekdays"
      ? schedule.weekdays.map((d) => WEEKDAY_LABELS[d]).join(", ")
      : schedule.frequency === "custom_dates"
        ? schedule.custom_dates.join(", ")
        : schedule.frequency === "shift_based"
          ? schedule.shift?.name || ""
          : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const deadline =
    schedule.deadline_type === "time"
      ? `Due By ${schedule.deadline_time || ""}`
      : `${plural(schedule.deadline_minutes || 0, "minute", "minutes")} to finish`;
  const channel = schedule.employee?.channel || "whatsapp";
  return (
    <li>
      <div className="hy-sop-list-main">
        <p className="hy-sop-item-title">{name}</p>
        <p className="hy-small">
          {schedule.property?.name} · {who}
        </p>
        <p className="hy-muted hy-small">
          {when} · Starts {schedule.start_time} · {deadline}
        </p>
        <p className="hy-muted hy-small">
          {schedule.next_run_at ? `Next Run: ${dateTimeText(schedule.next_run_at, zone)}` : "No run in the next 14 days"}
        </p>
        {schedule.sop?.status !== "published" ? (
          <p className="hy-small" style={{ color: "var(--hy-amber)" }}>
            The SOP is not published, so no new runs are created.
          </p>
        ) : null}
        {schedule.employee && channel === "whatsapp" && schedule.employee.whatsapp_status !== "active" ? (
          <p className="hy-small" style={{ color: "var(--hy-amber)" }}>
            {schedule.employee.full_name}'s WhatsApp is {WHATSAPP_STATUS_LABELS[schedule.employee.whatsapp_status]}: checklists go
            only to Active numbers.
          </p>
        ) : null}
        {setStatus.error ? <Alert>{errText(setStatus.error)}</Alert> : null}
        <div className="hy-sop-row-actions" style={{ marginTop: 8 }}>
          <Btn small aria-label={`Edit the schedule of ${name}`} onClick={onEdit}>
            Edit
          </Btn>
          <Btn
            small
            busy={setStatus.busy}
            onClick={async () => {
              const r = await setStatus.run({ id: schedule.id, status: schedule.status === "active" ? "paused" : "active" });
              if (r.ok) onChanged();
            }}
          >
            {schedule.status === "active" ? "Pause" : "Resume"}
          </Btn>
          <Btn small onClick={onOverrides}>
            Holidays And Changes
          </Btn>
        </div>
      </div>
      <div className="hy-sop-list-side">
        <Badge tone={schedule.status === "active" ? "green" : ""}>{schedule.status === "active" ? "Active" : "Paused"}</Badge>
        {schedule.workflow_label ? <Badge>{WORKFLOW_LABELS[schedule.workflow_label]}</Badge> : null}
        {schedule.overrides.length > 0 ? <Badge>{plural(schedule.overrides.length, "date changed", "dates changed")}</Badge> : null}
      </div>
    </li>
  );
}

export default function SchedulesPage({ go }) {
  const [filters, setFilters] = useState({ property_id: "", status: "" });
  const params = new URLSearchParams({ page_size: "100" });
  if (filters.property_id) params.set("property_id", filters.property_id);
  if (filters.status) params.set("status", filters.status);
  const query = params.toString();
  const options = useLoad(() => hygieneApi.get("schedules/options"), "options");
  const list = useLoad(() => hygieneApi.get(`schedules?${query}`), query);
  const [sheet, setSheet] = useState(null);

  const intro = <p className="hy-muted hy-small">When each SOP goes out on WhatsApp, to whom, and by when it must be done.</p>;
  if ((options.loading && !options.data) || (list.loading && !list.data)) {
    return (
      <>
        {intro}
        <Loading />
      </>
    );
  }
  if (options.error || (list.error && !list.data)) {
    return (
      <>
        {intro}
        <ErrorBox
          error={options.error || list.error}
          onRetry={() => {
            options.reload();
            list.reload();
          }}
        />
      </>
    );
  }
  const opts = options.data;
  const data = list.data;
  const filtered = Boolean(filters.property_id || filters.status);
  const canCreate = opts.sops.length > 0;
  const refresh = () => list.reload();

  return (
    <div>
      {intro}
      {canCreate ? (
        <div className="hy-sop-actions">
          <Btn variant="primary" onClick={() => setSheet({ kind: "form", schedule: null })}>
            + New Schedule
          </Btn>
        </div>
      ) : null}
      <div className="hy-card">
        <div className="hy-sop-filters" role="search" aria-label="Filter schedules">
          <Select label="Property" value={filters.property_id} onChange={(e) => setFilters((f) => ({ ...f, property_id: e.target.value }))}>
            <option value="">All Properties</option>
            {opts.properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Select label="Status" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </Select>
        </div>
      </div>
      {list.error ? <Alert>{errText(list.error)}</Alert> : null}
      {data.total === 0 ? (
        filtered ? (
          <Empty title="No Schedules Match" body="Try other filters." />
        ) : !canCreate ? (
          <Empty
            title="No Published SOP Yet"
            body="Publish an SOP first, then schedule it here."
            action={
              <Btn variant="primary" onClick={() => go("sops")}>
                Go To SOPs
              </Btn>
            }
          />
        ) : (
          <Empty title="No schedules yet" body="Create a schedule to send an SOP on WhatsApp at a set time." />
        )
      ) : (
        <div className="hy-card">
          <p className="hy-muted hy-small" aria-live="polite" style={{ marginTop: 0 }}>
            {plural(data.total, "schedule", "schedules")}
            {list.loading ? " · Loading…" : ""}
          </p>
          <ul className="hy-sop-list">
            {data.schedules.map((s) => (
              <ScheduleRow
                key={s.id}
                schedule={s}
                onChanged={refresh}
                onEdit={() => setSheet({ kind: "form", schedule: s })}
                onOverrides={() => setSheet({ kind: "overrides", schedule: s })}
              />
            ))}
          </ul>
        </div>
      )}
      {sheet?.kind === "form" ? (
        <ScheduleForm
          options={opts}
          schedule={sheet.schedule}
          onClose={() => setSheet(null)}
          onSaved={() => {
            setSheet(null);
            refresh();
          }}
        />
      ) : null}
      {sheet?.kind === "overrides" ? (
        <OverridesSheet
          schedule={sheet.schedule}
          onClose={() => setSheet(null)}
          onSaved={() => {
            setSheet(null);
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}
