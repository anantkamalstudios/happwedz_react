// Corrective actions: soonest due first, with status, "Overdue", owner, what it came from and the due time in the
// venue's own time; filters status ("Not closed" by default), venue, area, owner and "Only overdue"; "Create corrective
// action". ?status=, ?overdue=true, ?owner=me open it filtered; ?new=1 opens the form; ?id= opens one action:
// what it came from, owner and due time (assign / reassign, change due), the owner's work (Start, photos of the fixed
// item, what was done, Mark as completed), Verify and Close, what was done, history and escalations. Refreshed every
// 15 seconds. HygieneTrack: GET /actions, GET /actions/:id, POST /actions/:id/assign { owner }, PUT /actions/:id/due
// { due_at }, POST /actions/:id/start, POST /actions/:id/evidence (image body), POST /actions/:id/complete
// { action_taken }, POST /actions/:id/verify, POST /actions/:id/close.
import React, { useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import { ACTION_EVENTS, ACTION_STATUS, ACTION_STATUS_FILTERS, ROLES, actorText } from "./labels";
import CreateActionDrawer, { OwnerOptions } from "./CreateActionDrawer";
import {
  Badge,
  ActionStatusBadge,
  OverdueBadge,
  Loading,
  ErrorBox,
  Empty,
  Alert,
  Info,
  BackButton,
  Pager,
  Field,
  Facts,
  PhotoStrip,
  PhotoViewer,
  EscalationLog,
} from "./common";
import {
  PAGE_SIZE,
  enc,
  isNotFound,
  isPlanOff,
  useLoad,
  useAction,
  serverFields,
  dateTime,
  localToIso,
  isoToLocal,
  ownerOf,
  useOwnerOptions,
} from "./util";

const MAX_PHOTOS = 10;
const PHOTO_MB = 10;
const TAKEN_MAX = 1000;
const STATUS_KEYS = ACTION_STATUS_FILTERS.map(([k]) => k);

function ActionCard({ a, onOpen }) {
  const zone = a.property?.time_zone;
  const from = a.item
    ? `From “${a.item.text?.en}” in ${a.run?.sop_name || ""}`
    : a.run
      ? `From ${a.run.sop_name}`
      : null;
  return (
    <li>
      <button type="button" className="hy-cl-card" onClick={onOpen}>
        <div style={{ minWidth: 0 }}>
          <p className="hy-cl-card-title">{a.title}</p>
          <p className="hy-cl-card-line">
            {[a.property?.name, a.department?.name, a.owner?.name || "No owner yet"].filter(Boolean).join(" · ")}
          </p>
          {from && <p className="hy-cl-card-muted">{from}</p>}
          <p className="hy-cl-card-muted">Due {dateTime(a.due_at, zone)}</p>
        </div>
        <div className="hy-cl-card-badges">
          {a.overdue && <OverdueBadge />}
          <ActionStatusBadge status={a.status} />
          {a.auto_created && <Badge>Created automatically</Badge>}
        </div>
      </button>
    </li>
  );
}

function ActionsList({ go, params }) {
  const [filters, setFilters] = useState(() => ({
    status: STATUS_KEYS.includes(params.get("status")) ? params.get("status") : "not_closed",
    property_id: "",
    department_id: "",
    owner: params.get("owner") === "me" ? "me" : "",
    overdue: params.get("overdue") === "true",
    page: 1,
  }));
  const [creating, setCreating] = useState(params.get("new") === "1");
  const query = { status: filters.status, page: filters.page, page_size: PAGE_SIZE };
  for (const k of ["property_id", "department_id", "owner"]) if (filters[k]) query[k] = filters[k];
  if (filters.overdue) query.overdue = "true";
  const list = useLoad(() => hygieneApi.get("actions", query), JSON.stringify(query));
  const set = (patch) => setFilters((f) => ({ ...f, ...patch, page: patch.page ?? 1 }));
  const properties = list.data?.filters?.properties || [];
  const allDepartments = list.data?.filters?.departments || [];
  const departments = allDepartments.filter((d) => !filters.property_id || d.property_id === filters.property_id);
  const owners = list.data?.filters?.owners || [];

  let body;
  if (list.loading && !list.data) body = <Loading />;
  else if (list.error) body = <ErrorBox error={list.error} onRetry={list.reload} />;
  else {
    const data = list.data;
    const from = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1;
    const to = Math.min(data.total, data.page * data.page_size);
    const defaults =
      filters.status === "not_closed" && !filters.property_id && !filters.department_id && !filters.owner && !filters.overdue;
    body =
      data.total === 0 ? (
        defaults ? (
          <Empty
            title="No open corrective actions"
            body="A corrective action is created for every critical problem, or by a manager from a problem or a checklist item."
          />
        ) : (
          <Empty title="No corrective actions match" body="Change or clear the filters." />
        )
      ) : (
        <section style={{ opacity: list.loading ? 0.6 : 1 }}>
          <p className="hy-cl-count" aria-live="polite">
            Showing {from}–{to} of {data.total}
          </p>
          <ul className="hy-cl-cards">
            {data.actions.map((a) => (
              <ActionCard key={a.id} a={a} onOpen={() => go("actions", { id: a.id })} />
            ))}
          </ul>
          <Pager page={data.page} total={data.total} onPage={(page) => set({ page })} />
        </section>
      );
  }
  const overdue = list.data?.overdue ?? 0;

  return (
    <>
      <div className="hy-cl-head">
        <h2 className="hy-cl-title">Corrective actions</h2>
        <div className="hy-cl-head-actions">
          <button type="button" className="hy-btn" onClick={() => go("exceptions")}>
            Problems
          </button>
          {list.data?.can_create && (
            <button type="button" className="hy-btn hy-btn-primary" onClick={() => setCreating(true)}>
              Create corrective action
            </button>
          )}
        </div>
      </div>
      {overdue > 0 && !filters.overdue && (
        <div className="hy-cl-banner hy-cl-banner-red">
          <p className="hy-small">
            {overdue === 1 ? "1 corrective action is overdue." : `${overdue} corrective actions are overdue.`}
          </p>
          <button type="button" className="hy-btn hy-btn-sm" onClick={() => set({ overdue: true, status: "not_closed" })}>
            Show only overdue
          </button>
        </div>
      )}
      <div className="hy-card" role="search" aria-label="Filter corrective actions">
        <div className="hy-cl-filters is-wide">
          <Field id="cl-act-status" label="Status">
            <select id="cl-act-status" className="hy-select" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
              {ACTION_STATUS_FILTERS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-act-property" label="Venue">
            <select
              id="cl-act-property"
              className="hy-select"
              value={filters.property_id}
              onChange={(e) => set({ property_id: e.target.value, department_id: "" })}
            >
              <option value="">All venues</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-act-department" label="Area">
            <select
              id="cl-act-department"
              className="hy-select"
              value={filters.department_id}
              onChange={(e) => set({ department_id: e.target.value })}
            >
              <option value="">All areas</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="cl-act-owner" label="Owner">
            <select id="cl-act-owner" className="hy-select" value={filters.owner} onChange={(e) => set({ owner: e.target.value })}>
              <option value="">Anyone</option>
              <option value="me">Me</option>
              {owners.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.name}
                </option>
              ))}
            </select>
          </Field>
          <label className="hy-cl-check" style={{ alignSelf: "end" }}>
            <input type="checkbox" checked={filters.overdue} onChange={(e) => set({ overdue: e.target.checked })} />
            Only overdue
          </label>
        </div>
      </div>
      {body}
      {creating && list.data?.can_create && (
        <CreateActionDrawer
          source={{ kind: "freehand", properties, departments: allDepartments }}
          onClose={() => setCreating(false)}
          onCreated={(id) => go("actions", { id })}
        />
      )}
    </>
  );
}

/** Who does it and when it is due, while the action is not completed. */
function ManagePanel({ detail, onDetail }) {
  const a = detail.action;
  const options = useOwnerOptions(a.property?.id || "");
  const current = a.owner ? `${a.owner.type}:${a.owner.id}` : "";
  const [owner, setOwner] = useState(current);
  const [due, setDue] = useState(() => isoToLocal(a.due_at, a.time_zone));
  const [problem, setProblem] = useState({});
  const assign = useAction();
  const changeDue = useAction();
  const error = assign.error || changeDue.error;
  const server = serverFields(error);
  const ownerChanged = owner !== "" && owner !== current;
  const saveOwner = async () => {
    const o = ownerOf(owner);
    if (!o) return setProblem({ owner: "Choose who does it." });
    setProblem({});
    changeDue.reset();
    try {
      onDetail(await assign.run(() => hygieneApi.post(`actions/${enc(a.id)}/assign`, { owner: o })));
    } catch {
      /* shown below */
    }
    return undefined;
  };
  const saveDue = async (e) => {
    e.preventDefault();
    const iso = localToIso(due, a.time_zone);
    if (!iso || new Date(iso).getTime() <= Date.now()) return setProblem({ due_at: "Choose a due date and time in the future." });
    setProblem({});
    assign.reset();
    try {
      onDetail(await changeDue.run(() => hygieneApi.put(`actions/${enc(a.id)}/due`, { due_at: iso })));
    } catch {
      /* shown below */
    }
    return undefined;
  };
  return (
    <section className="hy-card">
      <h3 className="hy-cl-h3">Owner and due time</h3>
      {error && Object.keys(server).length === 0 && <Alert error={error} />}
      <Field
        id="cl-act-assign"
        label={a.owner ? "Reassign to" : "Assign to"}
        error={problem.owner || server.owner || server["owner.id"]}
      >
        <select id="cl-act-assign" className="hy-select" value={owner} onChange={(e) => setOwner(e.target.value)}>
          <option value="">Choose who does it</option>
          <OwnerOptions owners={options.data?.owners} />
        </select>
      </Field>
      <button type="button" className="hy-btn" disabled={!ownerChanged || assign.busy} onClick={saveOwner}>
        {assign.busy ? "Saving…" : a.owner ? "Reassign" : "Assign"}
      </button>
      <form noValidate onSubmit={saveDue} style={{ marginTop: 14 }}>
        <Field
          id="cl-act-due"
          label="Due"
          hint={`The venue's own time (${a.time_zone}).`}
          error={problem.due_at || server.due_at}
        >
          <input
            id="cl-act-due"
            type="datetime-local"
            className="hy-input"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </Field>
        <button type="submit" className="hy-btn" disabled={changeDue.busy}>
          {changeDue.busy ? "Saving…" : "Change due time"}
        </button>
      </form>
    </section>
  );
}

/** The owner's work: Start, then photos of the fixed item and what was done, then Mark as completed. */
function WorkPanel({ detail, onDetail }) {
  const a = detail.action;
  const start = useAction();
  const photo = useAction();
  const complete = useAction();
  const [taken, setTaken] = useState(a.action_taken || "");
  const [problem, setProblem] = useState({});
  const fileRef = useRef(null);
  const error = start.error || photo.error || complete.error;
  const server = serverFields(error);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!String(file.type).startsWith("image/")) return setProblem({ photo: "Choose a photo (an image file)." });
    if (file.size > PHOTO_MB * 1024 * 1024) return setProblem({ photo: "The photo is too large." });
    setProblem({});
    try {
      onDetail(await photo.run(() => hygieneApi.upload(`actions/${enc(a.id)}/evidence`, file)));
    } catch {
      /* shown below */
    }
    return undefined;
  };
  const submit = async (e) => {
    e.preventDefault();
    const found = {
      ...(taken.trim().length >= 3 ? {} : { action_taken: "Write what was done (at least 3 characters)." }),
      ...(detail.photos.length > 0 ? {} : { photo: "Add a photo of the fixed item first." }),
    };
    setProblem(found);
    if (Object.keys(found).length) return;
    try {
      onDetail(await complete.run(() => hygieneApi.post(`actions/${enc(a.id)}/complete`, { action_taken: taken.trim() })));
    } catch {
      /* shown below */
    }
  };
  return (
    <section className="hy-card" style={{ background: "var(--hy-brand-soft)", borderColor: "#f7c3da" }}>
      <h3 className="hy-cl-h3">Your work on it</h3>
      {error && Object.keys(server).length === 0 && <Alert error={error} />}
      {a.status === "assigned" ? (
        <>
          <p className="hy-small">
            Start when you begin fixing it. Then add a photo of the fixed item and write what you did.
          </p>
          <button
            type="button"
            className="hy-btn hy-btn-primary"
            disabled={start.busy}
            onClick={async () => {
              try {
                onDetail(await start.run(() => hygieneApi.post(`actions/${enc(a.id)}/start`, {})));
              } catch {
                /* shown above */
              }
            }}
          >
            {start.busy ? "Starting…" : "Start"}
          </button>
        </>
      ) : (
        <form noValidate onSubmit={submit}>
          <p className="hy-small" style={{ fontWeight: 600, margin: 0 }}>
            Photos of the fixed item
          </p>
          <p className="hy-muted hy-cl-xs">
            At least one is needed. Up to {MAX_PHOTOS} photos, each up to {PHOTO_MB} MB.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            tabIndex={-1}
            onChange={onFile}
          />
          <button
            type="button"
            className="hy-btn"
            disabled={photo.busy || detail.photos.length >= MAX_PHOTOS}
            onClick={() => fileRef.current?.click()}
          >
            {photo.busy ? "Uploading…" : "Add a photo"}
          </button>
          {problem.photo && <div className="hy-field-error">{problem.photo}</div>}
          <div style={{ marginTop: 14 }}>
            <Field
              id="cl-act-taken"
              label="What was done"
              hint="For example: Replaced the door seal; the fridge is at 4 °C again."
              error={problem.action_taken || server.action_taken}
            >
              <textarea
                id="cl-act-taken"
                className="hy-textarea"
                rows={4}
                maxLength={TAKEN_MAX}
                value={taken}
                onChange={(e) => setTaken(e.target.value)}
              />
            </Field>
          </div>
          <button type="submit" className="hy-btn hy-btn-primary" disabled={complete.busy}>
            {complete.busy ? "Saving…" : "Mark as completed"}
          </button>
        </form>
      )}
    </section>
  );
}

function ActionDetailView({ detail, onDetail, go }) {
  const a = detail.action;
  const zone = a.time_zone;
  const time = (iso) => (iso ? dateTime(iso, zone) : null);
  const by = (name, at) => (at ? `${name || "Someone"}, ${time(at)}` : null);
  const verify = useAction();
  const close = useAction();
  const [photo, setPhoto] = useState(null);
  const finished = ["completed", "verified", "closed"].includes(a.status);
  const actionError = verify.error || close.error;
  const decide = async (kind, act) => {
    (kind === "verify" ? close : verify).reset();
    try {
      onDetail(await act.run(() => hygieneApi.post(`actions/${enc(a.id)}/${kind}`, {})));
    } catch {
      /* shown below */
    }
  };
  return (
    <>
      <div className="hy-cl-head">
        <h2 className="hy-cl-title">{a.title}</h2>
      </div>
      <div className="hy-cl-badges">
        <ActionStatusBadge status={a.status} />
        {a.overdue && <OverdueBadge />}
        {a.auto_created && <Badge>Created automatically</Badge>}
      </div>
      {a.status === "closed" && <Info>This corrective action is closed. Its history stays as it is.</Info>}
      {a.in_whatsapp && <Info>The owner is working on it in their WhatsApp chat.</Info>}
      {a.waiting_for_whatsapp && !a.in_whatsapp && (
        <Info>It will be offered in the owner's WhatsApp chat once their running checklist is finished.</Info>
      )}

      <section className="hy-card" aria-label="About this corrective action">
        {(a.exception || a.run) && (
          <p className="hy-cl-inline" style={{ gap: 16, marginBottom: 12 }}>
            {a.exception && (
              <button type="button" className="hy-cl-link-btn" onClick={() => go("exceptions", { id: a.exception.id })}>
                Open the problem
              </button>
            )}
            {a.run && (
              <button type="button" className="hy-cl-link-btn" onClick={() => go("checklists", { id: a.run.id })}>
                Open {a.run.sop_name}
              </button>
            )}
          </p>
        )}
        {a.item && (
          <p className="hy-small hy-cl-wrap" style={{ marginBottom: 12 }}>
            Item {a.item.position}: {a.item.text?.en}
            {detail.answer && <span className="hy-muted"> · Answer: {detail.answer.display}</span>}
          </p>
        )}
        <Facts
          items={[
            ["Venue", a.property?.name],
            ["Area", a.department?.name],
            [
              "Owner",
              a.owner ? `${a.owner.name || "Someone"}${a.owner.whatsapp ? " · on WhatsApp" : ""}` : "No owner yet",
            ],
            ["Due", time(a.due_at)],
            [
              "Created",
              a.auto_created ? `Automatically for a critical problem, ${time(a.created_at)}` : by(a.created_by, a.created_at),
            ],
            ["Started", time(a.started_at)],
            [
              "Completed",
              a.completed_at
                ? `${by(a.completed_by, a.completed_at)}${a.completed_via ? ` · ${a.completed_via === "whatsapp" ? "on WhatsApp" : "on the web"}` : ""}`
                : null,
            ],
            ["Verified", by(a.verified_by, a.verified_at)],
            ["Closed", by(a.closed_by, a.closed_at)],
          ]}
        />
        {(detail.can_verify || detail.can_close || detail.completed_by_me) && (
          <div style={{ marginTop: 12 }}>
            <Alert error={actionError} />
            {detail.completed_by_me && <p className="hy-muted hy-small">You completed it: someone else verifies it.</p>}
            <div className="hy-cl-actions">
              {detail.can_verify && (
                <button type="button" className="hy-btn hy-btn-primary" disabled={verify.busy} onClick={() => decide("verify", verify)}>
                  {verify.busy ? "Verifying…" : "Verify"}
                </button>
              )}
              {detail.can_close && (
                <button
                  type="button"
                  className={`hy-btn ${detail.can_verify ? "" : "hy-btn-primary"}`}
                  disabled={close.busy}
                  onClick={() => decide("close", close)}
                >
                  {close.busy ? "Closing…" : "Close"}
                </button>
              )}
            </div>
            {detail.can_close && a.exception && a.exception.status !== "resolved" && (
              <p className="hy-muted hy-small" style={{ marginTop: 8 }}>
                Closing also resolves the problem, with what was done as its note.
              </p>
            )}
          </div>
        )}
      </section>

      {detail.can_manage && !finished && <ManagePanel key={`${a.owner?.id}-${a.due_at}`} detail={detail} onDetail={onDetail} />}
      {detail.can_work && <WorkPanel detail={detail} onDetail={onDetail} />}

      {(a.action_taken || detail.photos.length > 0) && (
        <section className="hy-card">
          <h3 className="hy-cl-h3">What was done</h3>
          {a.action_taken && <p className="hy-small hy-cl-pre">{a.action_taken}</p>}
          <PhotoStrip photos={detail.photos} label={`Photos of ${a.title}`} onOpen={setPhoto} />
        </section>
      )}

      <section className="hy-cl-section">
        <h3 className="hy-cl-h3">History</h3>
        <ol className="hy-cl-rows">
          {detail.events.map((e) => {
            const step = typeof e.data?.step === "string" ? e.data.step : null;
            return (
              <li key={e.id} className="hy-cl-row-item">
                <div className="hy-cl-split">
                  <span className="hy-small">
                    {ACTION_EVENTS[e.kind] || e.kind}
                    {e.to_status && e.from_status !== e.to_status && (
                      <span className="hy-muted"> · now {(ACTION_STATUS[e.to_status] || [e.to_status])[0]}</span>
                    )}
                    {step && ["department_head", "general_manager", "owner"].includes(step) && (
                      <span className="hy-muted"> · {ROLES[step]}</span>
                    )}{" "}
                    · <span className="hy-muted">{actorText(e.actor_type, e.actor_name)}</span>
                  </span>
                  <span className="hy-muted hy-small">{time(e.created_at)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {detail.escalations.length > 0 && (
        <section className="hy-card">
          <EscalationLog entries={detail.escalations} zone={zone} />
        </section>
      )}

      {photo !== null && (
        <PhotoViewer
          title={`Photos of ${a.title}`}
          photos={detail.photos}
          index={photo}
          onIndex={setPhoto}
          onClose={() => setPhoto(null)}
        />
      )}
    </>
  );
}

function ActionDetail({ id, go }) {
  const q = useLoad(() => hygieneApi.get(`actions/${enc(id)}`), id, { poll: 15000 });
  const back = <BackButton onClick={() => go("actions")}>Corrective actions</BackButton>;
  if (q.loading && !q.data) {
    return (
      <>
        {back}
        <Loading />
      </>
    );
  }
  if (q.error && !q.data) {
    const status = q.error?.response?.status;
    return (
      <>
        {back}
        {isNotFound(q.error) ? (
          <div className="hy-card hy-center">
            <p className="hy-cl-state-title">Corrective action not found</p>
            <p className="hy-muted">It does not exist, or it is not one you can see.</p>
          </div>
        ) : status === 403 && !isPlanOff(q.error) && !q.error?.response?.data?.code ? (
          <div className="hy-card hy-center">
            <p className="hy-cl-state-title">No access</p>
            <p className="hy-muted">You do not have permission to view this page.</p>
          </div>
        ) : (
          <ErrorBox error={q.error} onRetry={q.reload} />
        )}
      </>
    );
  }
  return (
    <>
      {back}
      <ActionDetailView detail={q.data} onDetail={q.setData} go={go} />
    </>
  );
}

export default function ActionsPage({ go, params }) {
  const id = params.get("id");
  if (id) return <ActionDetail key={id} id={id} go={go} />;
  return <ActionsList go={go} params={params} />;
}
