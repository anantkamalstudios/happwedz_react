// One person (HygieneTrack people/profile-screen.tsx): initials, name and job title, Call and WhatsApp, three stats over
// the last 30 days (points, done on time, overdue), the last 7 days as a chart, their leave with "Add leave", and
// "Delegate tasks". More: Edit and Deactivate. GET employees/:id/profile, POST/DELETE employees/:id/leave,
// POST employees/:id/delegate, GET employees/:id (for Edit).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import AssigneePicker from "../sops/AssigneePicker";
import { dateText, enc, errText, plural, statusOf, useAction, useLoad } from "../sops/sopShared";
import { Alert, BackLink, Btn, ErrorBox, Initials, Loading, Select, Sheet, TextInput, WhatsappBadge } from "../sops/sopUi";
import EmployeeForm from "./EmployeeForm";

const todayText = () => new Date().toISOString().slice(0, 10);

function LeaveSheet({ id, onClose, onDone }) {
  const [value, setValue] = useState({ start_date: todayText(), end_date: todayText(), reason: "" });
  const [problem, setProblem] = useState(null);
  const add = useAction((body) => hygieneApi.post(`employees/${enc(id)}/leave`, body));
  const submit = async (e) => {
    e.preventDefault();
    if (!value.start_date || !value.end_date || value.end_date < value.start_date) {
      setProblem("The last day must be on or after the first.");
      return;
    }
    setProblem(null);
    const r = await add.run({ start_date: value.start_date, end_date: value.end_date, reason: value.reason.trim() || null });
    if (r.ok) onDone();
  };
  return (
    <Sheet
      title="Add Leave"
      onClose={onClose}
      footer={
        <>
          <Btn variant="primary" type="submit" form="hy-ppl-leave" busy={add.busy}>
            Add Leave
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <form id="hy-ppl-leave" noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">
          Whole days, the first and last included. No checklist is sent to this person on these days; delegate their work so
          someone else does it.
        </p>
        {add.error ? <Alert>{errText(add.error)}</Alert> : null}
        <div className="hy-sop-two">
          <TextInput type="date" label="First Day" value={value.start_date} onChange={(e) => setValue((v) => ({ ...v, start_date: e.target.value }))} />
          <TextInput type="date" label="Last Day" value={value.end_date} error={problem} onChange={(e) => setValue((v) => ({ ...v, end_date: e.target.value }))} />
        </div>
        <TextInput label="Reason (optional)" maxLength={200} value={value.reason} onChange={(e) => setValue((v) => ({ ...v, reason: e.target.value }))} />
      </form>
    </Sheet>
  );
}

const INCLUDES = { runs: "Their Open Checklists In These Dates", schedules: "Their Steps In Schedules", both: "Both" };

function DelegateSheet({ profile, onClose, onDone }) {
  const [to, setTo] = useState(null);
  const [dates, setDates] = useState({ from_date: todayText(), to_date: todayText() });
  const [include, setInclude] = useState("both");
  const [problems, setProblems] = useState({});
  const delegate = useAction((body) => hygieneApi.post(`employees/${enc(profile.employee.id)}/delegate`, body));
  const result = delegate.data;
  const submit = async (e) => {
    e.preventDefault();
    const found = {
      ...(to ? {} : { to: "Choose who takes over." }),
      ...(dates.from_date && dates.to_date && dates.to_date >= dates.from_date ? {} : { dates: "The last day must be on or after the first." }),
    };
    setProblems(found);
    if (!to || Object.keys(found).length > 0) return;
    const r = await delegate.run({ to_employee_id: to, ...dates, include });
    if (r.ok) onDone();
  };
  return (
    <Sheet title={`Delegate ${profile.employee.full_name}'s Tasks`} onClose={onClose}>
      {result ? (
        <div>
          <Alert tone="success">
            {plural(result.runs_moved, "checklist moved", "checklists moved")},{" "}
            {plural(result.steps_moved, "schedule step handed over", "schedule steps handed over")}.
          </Alert>
          {result.runs_skipped.length > 0 ? (
            <>
              <p className="hy-sop-legend">Not Moved</p>
              <ul className="hy-muted hy-small">
                {result.runs_skipped.map((r) => (
                  <li key={r.run_id}>
                    {r.sop_name}: {r.reason}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <Btn variant="primary" onClick={onClose}>
            Close
          </Btn>
        </div>
      ) : (
        <form noValidate onSubmit={submit}>
          <p className="hy-muted hy-small">Someone else of the same property takes over while this person is away.</p>
          {delegate.error ? <Alert>{errText(delegate.error)}</Alert> : null}
          <AssigneePicker
            label="Who Takes Over"
            value={to}
            onChange={setTo}
            propertyIds={profile.employee.property_ids}
            disabledIds={[profile.employee.id]}
            error={problems.to}
          />
          <div className="hy-sop-two">
            <TextInput type="date" label="From" value={dates.from_date} onChange={(e) => setDates((d) => ({ ...d, from_date: e.target.value }))} />
            <TextInput type="date" label="Until" value={dates.to_date} error={problems.dates} onChange={(e) => setDates((d) => ({ ...d, to_date: e.target.value }))} />
          </div>
          <Select
            label="What Moves"
            hint={
              include === "runs"
                ? "Each checklist moved is sent to the new person on WhatsApp (one message each)."
                : "Their steps in the schedules go to the new person from the next checklists on, and stay with them until you change them back in Schedules."
            }
            value={include}
            onChange={(e) => setInclude(e.target.value)}
          >
            {Object.entries(INCLUDES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <div className="hy-sop-inline">
            <Btn variant="primary" type="submit" busy={delegate.busy}>
              Delegate
            </Btn>
            <Btn onClick={onClose}>Close</Btn>
          </div>
        </form>
      )}
    </Sheet>
  );
}

function SevenDays({ days }) {
  const long = (d) =>
    new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const short = (d) => new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const tip = (d) =>
    d.on_leave ? `${long(d.date)}: on leave` : d.pct == null ? `${long(d.date)}: nothing due` : `${long(d.date)}: ${d.pct}% done (${d.done} of ${d.total} items)`;
  return (
    <figure style={{ margin: 0 }}>
      <figcaption className="hy-sop-h3">Last 7 Days</figcaption>
      <div className="hy-ppl-chart" role="img" aria-label={days.map(tip).join("; ")}>
        {days.map((d) => (
          <div key={d.date} className="hy-ppl-bar-col" title={tip(d)}>
            <div className="hy-ppl-bar-track">
              {d.on_leave ? (
                <div className="hy-ppl-bar is-leave" style={{ height: "100%" }} />
              ) : d.pct != null ? (
                <div className="hy-ppl-bar" style={{ height: `${Math.max(2, d.pct)}%` }} />
              ) : null}
            </div>
            <span className="hy-muted" style={{ fontSize: 12 }}>
              {short(d.date)}
            </span>
          </div>
        ))}
      </div>
      <div className="hy-sop-inline hy-muted" style={{ fontSize: 12, marginTop: 6, gap: 14 }}>
        <span className="hy-sop-inline">
          <span className="hy-ppl-key" /> Performance (% Of Items Done)
        </span>
        <span className="hy-sop-inline">
          <span className="hy-ppl-key is-leave" /> Leave
        </span>
      </div>
    </figure>
  );
}

function MoreMenu({ id, active, onChanged }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const employee = useLoad(() => hygieneApi.get(`employees/${enc(id)}`), `emp-${id}`, editing);
  const options = useLoad(() => hygieneApi.get("employees/options"), "emp-options", editing);
  const update = useAction(() => hygieneApi.patch(`employees/${enc(id)}`, { status: "inactive" }));
  return (
    <div style={{ position: "relative" }}>
      <Btn small aria-label="More actions" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        ⋮
      </Btn>
      {open ? (
        <div className="hy-ppl-menu">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setEditing(true);
            }}
          >
            Edit
          </button>
          {active ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setConfirming(true);
              }}
            >
              Deactivate
            </button>
          ) : null}
        </div>
      ) : null}
      {editing && (employee.loading || options.loading) && !(employee.data && options.data) ? (
        <Sheet title="Edit" onClose={() => setEditing(false)}>
          <Loading />
        </Sheet>
      ) : null}
      {editing && (employee.error || options.error) ? (
        <Sheet title="Edit" onClose={() => setEditing(false)}>
          <ErrorBox error={employee.error || options.error} onRetry={() => (employee.error ? employee.reload() : options.reload())} />
        </Sheet>
      ) : null}
      {editing && employee.data && options.data ? (
        <EmployeeForm
          employee={employee.data}
          options={options.data}
          onClose={() => setEditing(false)}
          onSaved={(res) => {
            setEditing(false);
            onChanged(res);
          }}
        />
      ) : null}
      {confirming ? (
        <Sheet title="Deactivate this person?" onClose={() => setConfirming(false)}>
          <p className="hy-muted hy-small">They stop receiving checklists on WhatsApp. Their history stays.</p>
          {update.error ? <Alert>{errText(update.error)}</Alert> : null}
          <div className="hy-sop-inline">
            <Btn
              variant="danger"
              busy={update.busy}
              onClick={async () => {
                const r = await update.run();
                if (r.ok) {
                  setConfirming(false);
                  onChanged();
                }
              }}
            >
              Deactivate
            </Btn>
            <Btn onClick={() => setConfirming(false)}>Keep Active</Btn>
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}

export default function Profile({ id, go }) {
  const query = useLoad(() => hygieneApi.get(`employees/${enc(id)}/profile`), id);
  const remove = useAction((leaveId) => hygieneApi.del(`employees/${enc(id)}/leave/${enc(leaveId)}`));
  const [sheet, setSheet] = useState(null);
  const back = <BackLink onClick={() => go("people")}>All Staff</BackLink>;

  if (query.loading && !query.data) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (query.error && !query.data) {
    return (
      <>
        {back}
        {statusOf(query.error) === 404 ? (
          <div className="hy-card hy-center">
            <p style={{ fontWeight: 700 }}>Person not found</p>
            <p className="hy-muted hy-small">This person does not exist or is not in your properties or departments.</p>
          </div>
        ) : (
          <ErrorBox error={query.error} onRetry={query.reload} />
        )}
      </>
    );
  }
  const profile = query.data;
  const e = profile.employee;
  const digits = (e.whatsapp_number || "").replace(/\D/g, "");
  const role = e.job_title?.name || e.designation || "Employee";
  const stats = [
    ["Points", profile.points, ""],
    ["Done On Time", profile.done_on_time, ""],
    ["Overdue", profile.overdue, "var(--hy-red)"],
  ];

  return (
    <div>
      {back}
      <section className="hy-card">
        <div className="hy-sop-inline" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <Initials big name={e.full_name} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="hy-sop-title" style={{ marginBottom: 0 }}>
              {e.full_name}
            </h2>
            <p className="hy-muted hy-small" style={{ margin: "2px 0 6px" }}>
              {role}
            </p>
            <div className="hy-sop-inline">
              <WhatsappBadge status={e.whatsapp_status} />
              {e.status === "inactive" ? <span className="hy-muted hy-small">Inactive</span> : null}
            </div>
          </div>
          <MoreMenu
            id={e.id}
            active={e.status === "active"}
            onChanged={(res) => (res?.removed ? go("people") : query.reload())}
          />
        </div>
        {e.whatsapp_number ? (
          <div className="hy-sop-inline" style={{ marginTop: 12 }}>
            <a className="hy-btn hy-btn-sm" href={`tel:${e.whatsapp_number}`}>
              Call
            </a>
            <a className="hy-btn hy-btn-sm" href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          </div>
        ) : null}
      </section>

      <p className="hy-muted hy-small">Last {profile.period_days} Days</p>
      <div className="hy-ppl-stats">
        {stats.map(([label, value, color]) => (
          <div key={label} className="hy-card" style={{ marginBottom: 0, padding: 12 }}>
            <div className="hy-muted" style={{ fontSize: 12, fontWeight: 600 }}>
              {label}
            </div>
            <div className="hy-stat" style={color ? { color } : undefined}>
              {value}
            </div>
          </div>
        ))}
      </div>

      <section className="hy-card" style={{ marginTop: 14 }}>
        <SevenDays days={profile.last7} />
      </section>

      <section className="hy-card">
        <div className="hy-sop-inline" style={{ justifyContent: "space-between" }}>
          <h3 className="hy-sop-h3" style={{ margin: 0 }}>
            Leave
          </h3>
          {profile.can_manage_leave ? (
            <Btn small onClick={() => setSheet("leave")}>
              Add Leave
            </Btn>
          ) : null}
        </div>
        {remove.error ? <Alert>{errText(remove.error)}</Alert> : null}
        {profile.leaves.length === 0 ? (
          <p className="hy-muted hy-small">No leave coming up.</p>
        ) : (
          <ul className="hy-sop-list">
            {profile.leaves.map((l) => (
              <li key={l.id} style={{ alignItems: "center" }}>
                <span className="hy-small">
                  {l.start_date === l.end_date ? dateText(l.start_date) : `${dateText(l.start_date)} – ${dateText(l.end_date)}`}
                  {l.reason ? <span className="hy-muted"> · {l.reason}</span> : null}
                </span>
                {profile.can_manage_leave ? (
                  <Btn
                    small
                    variant="ghost"
                    busy={remove.busy && remove.vars === l.id}
                    aria-label={`Remove the leave from ${dateText(l.start_date)}`}
                    onClick={async () => {
                      const r = await remove.run(l.id);
                      if (r.ok) query.reload();
                    }}
                  >
                    Remove
                  </Btn>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {profile.can_delegate && e.status === "active" ? (
        <Btn variant="primary" onClick={() => setSheet("delegate")}>
          Delegate Tasks
        </Btn>
      ) : null}

      {sheet === "leave" ? (
        <LeaveSheet
          id={e.id}
          onClose={() => setSheet(null)}
          onDone={() => {
            setSheet(null);
            query.reload();
          }}
        />
      ) : null}
      {sheet === "delegate" ? <DelegateSheet profile={profile} onClose={() => setSheet(null)} onDone={query.reload} /> : null}
    </div>
  );
}
