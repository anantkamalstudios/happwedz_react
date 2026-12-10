// One step of a checklist run ("Open step"): points, answered or not, venue and city, help text, who assigned it,
// and tabs Details | Comments. Details: start, due, assigned to, references and evidence. Comments: the notes on this
// step with a box to add one ("Also send on WhatsApp" only while the person's 24-hour window is open). Reassign moves
// the person's unanswered steps to someone else of the venue with a reason; this checklist then shows Cancelled.
// HygieneTrack: GET /runs/:id/assignment, GET/POST /runs/:id/comments, POST /runs/:id/reassign,
// GET /schedules/assignees?property_id=.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { ItemProofs, ItemReferences } from "./Proofs";
import {
  Badge,
  Loading,
  Alert,
  Success,
  Tabs,
  Drawer,
  Field,
  Facts,
  PhotoStrip,
  PhotoViewer,
} from "./common";
import {
  enc,
  useLoad,
  useAction,
  dateTime,
  plural,
} from "./util";

const COMMENT_MAX = 2000;
const REASSIGN_REASON_MAX = 300;

function Details({ detail, item, assignment }) {
  const [photo, setPhoto] = useState(null);
  const zone = detail.run.property?.time_zone;
  return (
    <div>
      <Facts
        items={[
          ["Start", dateTime(detail.run.scheduled_for, zone)],
          ["Due", dateTime(detail.run.deadline_at, zone)],
          ["Assigned to", assignment?.assignee?.full_name || detail.run.employee?.full_name || "Not assigned"],
        ]}
      />
      <h4 className="hy-cl-h4" style={{ marginTop: 14 }}>
        References
      </h4>
      {item.references?.length ? (
        <ItemReferences item={item} label={false} />
      ) : (
        <p className="hy-muted hy-small">No references available</p>
      )}
      <h4 className="hy-cl-h4" style={{ marginTop: 14 }}>
        Evidence
      </h4>
      {item.answer?.display && <p className="hy-small">Answer: {item.answer.display}</p>}
      {item.photos.length === 0 ? (
        !item.proofs?.length && <p className="hy-muted hy-small">No photos for this step.</p>
      ) : (
        <PhotoStrip photos={item.photos} label="Photos of this step" size={80} onOpen={setPhoto} />
      )}
      <ItemProofs item={item} label={false} />
      {photo !== null && (
        <PhotoViewer
          title={item.text?.en}
          photos={item.photos}
          index={photo}
          onIndex={setPhoto}
          onClose={() => setPhoto(null)}
        />
      )}
    </div>
  );
}

function Comments({ runId, itemKey }) {
  const list = useLoad(() => hygieneApi.get(`runs/${enc(runId)}/comments?item_key=${enc(itemKey)}`), `${runId}:${itemKey}`);
  const add = useAction();
  const [body, setBody] = useState("");
  const [forward, setForward] = useState(false);
  const [problem, setProblem] = useState("");
  if (list.loading && !list.data) return <p className="hy-muted hy-small">Loading…</p>;
  if (list.error) return <Alert error={list.error} />;
  const data = list.data || { comments: [], can_comment: false, forward: { possible: false, reason: null } };
  const fwd = data.forward || { possible: false, reason: null };
  const submit = async (e) => {
    e.preventDefault();
    if (!body.trim()) return setProblem("Write the comment.");
    setProblem("");
    try {
      await add.run(() =>
        hygieneApi.post(`runs/${enc(runId)}/comments`, {
          body: body.trim(),
          item_key: itemKey,
          forward: forward && fwd.possible,
        })
      );
      setBody("");
      setForward(false);
      list.refresh();
    } catch {
      /* shown below */
    }
    return undefined;
  };
  return (
    <div>
      {data.comments.length === 0 ? (
        <p className="hy-muted hy-small">No comments yet.</p>
      ) : (
        <ol className="hy-list" style={{ display: "grid", gap: 8, marginBottom: 12 }}>
          {data.comments.map((c) => (
            <li key={c.id} className="hy-cl-info" style={{ margin: 0 }}>
              <p className="hy-muted hy-cl-xs" style={{ margin: 0 }}>
                {c.author?.name || "Someone"} · {dateTime(c.created_at)}
              </p>
              <p className="hy-small hy-cl-pre" style={{ margin: 0 }}>
                {c.body}
              </p>
            </li>
          ))}
        </ol>
      )}
      {data.can_comment && (
        <form noValidate onSubmit={submit}>
          <Alert error={add.error} />
          <Field id={`cl-comment-${itemKey}`} label="Add a comment" error={problem}>
            <textarea
              id={`cl-comment-${itemKey}`}
              className="hy-textarea"
              rows={3}
              maxLength={COMMENT_MAX}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          {fwd.reason !== "no_assignee" && (
            <>
              <label className="hy-cl-check">
                <input
                  type="checkbox"
                  checked={forward && fwd.possible}
                  disabled={!fwd.possible}
                  onChange={(e) => setForward(e.target.checked)}
                />
                Also send on WhatsApp to the person doing it
              </label>
              {!fwd.possible && <p className="hy-cl-check-note">Can't message this person on WhatsApp right now</p>}
            </>
          )}
          <p className="hy-muted hy-cl-xs">
            {forward
              ? "Everyone who can open this checklist sees it, and the person gets it on WhatsApp."
              : "Everyone who can open this checklist sees it."}
          </p>
          <button type="submit" className="hy-btn hy-btn-primary" disabled={add.busy}>
            {add.busy ? "Adding…" : "Add comment"}
          </button>
        </form>
      )}
    </div>
  );
}

function Reassign({ detail, assignment, onDone }) {
  const propertyId = detail.run.property?.id || "";
  const people = useLoad(
    () => hygieneApi.get(`schedules/assignees?property_id=${enc(propertyId)}`),
    propertyId,
    { enabled: Boolean(propertyId) }
  );
  const save = useAction();
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");
  const [problems, setProblems] = useState({});
  const current = detail.run.employee?.id;
  const list = (people.data?.people || []).filter((p) => !propertyId || (p.property_ids || []).includes(propertyId));
  const submit = async (e) => {
    e.preventDefault();
    const found = {
      ...(employeeId ? {} : { employee: "Choose who does it." }),
      ...(reason.trim().length >= 3 ? {} : { reason: "Enter the reason (at least 3 characters)." }),
    };
    setProblems(found);
    if (Object.keys(found).length) return;
    try {
      const out = await save.run(() =>
        hygieneApi.post(`runs/${enc(detail.run.id)}/reassign`, { employee_id: employeeId, reason: reason.trim() })
      );
      onDone({ runId: out.run_id, name: out.assignment?.assignee?.full_name || "" });
    } catch {
      /* shown below */
    }
  };
  const remaining = assignment?.remaining ?? 0;
  return (
    <form noValidate onSubmit={submit}>
      <p className="hy-muted hy-small">
        {remaining === 1
          ? "The step nobody has answered yet goes to someone else of this venue, with the same deadline. The current person is told if they are doing it now."
          : `The ${remaining} steps nobody has answered yet go to someone else of this venue, with the same deadline. The current person is told if they are doing it now.`}
      </p>
      <Alert error={save.error} />
      <Field id="cl-reassign-person" label="Reassign to" error={problems.employee}>
        <select
          id="cl-reassign-person"
          className="hy-select"
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
        >
          <option value="">{people.loading ? "Loading…" : "Choose a person"}</option>
          {list.map((p) => {
            const optedOut = p.whatsapp_status === "opted_out";
            return (
              <option key={p.id} value={p.id} disabled={optedOut || p.id === current}>
                {p.full_name}
                {p.role ? ` · ${p.role}` : ""}
                {optedOut ? " (opted out of WhatsApp)" : ""}
                {p.id === current ? " (doing it now)" : ""}
              </option>
            );
          })}
        </select>
        {people.error && <div className="hy-field-error">Could not load the staff of this venue.</div>}
      </Field>
      <Field
        id="cl-reassign-reason"
        label="Reason"
        hint="Why it moves, for the audit trail (3–300 characters)."
        error={problems.reason}
      >
        <input
          id="cl-reassign-reason"
          className="hy-input"
          maxLength={REASSIGN_REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
        {save.busy ? "Reassigning…" : "Reassign"}
      </button>
    </form>
  );
}

export default function StepDrawer({ detail, item, onClose, onChanged, openRun }) {
  const assignment = useLoad(() => hygieneApi.get(`runs/${enc(detail.run.id)}/assignment`), detail.run.id);
  const [tab, setTab] = useState("details");
  const [reassigning, setReassigning] = useState(false);
  const [moved, setMoved] = useState(null);
  const a = assignment.data;
  const log = detail.log;
  const assignedBy = a?.assigned_by
    ? `Assigned by ${a.assigned_by.name}`
    : log?.source === "follow_up"
      ? "A follow-up check of an earlier log"
      : log?.source && log.started_by
        ? `Started on demand by ${log.started_by}`
        : log?.source
          ? "Started on demand, not by the schedule"
          : "Assigned by the schedule";
  return (
    <Drawer title={item.text?.en || "Step"} onClose={onClose}>
      <div className="hy-cl-inline" style={{ marginBottom: 10 }}>
        {(item.points ?? 0) > 0 && <Badge>{plural(item.points, "point", "points")}</Badge>}
        {item.answer ? <Badge tone="green">Answered</Badge> : <Badge>Not answered yet</Badge>}
        {a?.property?.city && <Badge>{a.property.city}</Badge>}
        {a?.property && <Badge>{a.property.name}</Badge>}
      </div>
      {item.help?.en && <p className="hy-small hy-cl-pre">{item.help.en}</p>}
      <p className="hy-muted hy-small">{assignedBy}</p>
      {moved && (
        <Success>
          Reassigned to {moved.name}. This checklist is now cancelled.{" "}
          <button type="button" className="hy-cl-link-btn" onClick={() => openRun(moved.runId)}>
            Open the new checklist
          </button>
        </Success>
      )}
      {reassigning && !moved ? (
        <Reassign
          detail={detail}
          assignment={a}
          onDone={(next) => {
            setMoved(next);
            setReassigning(false);
            assignment.refresh();
            onChanged?.();
          }}
        />
      ) : (
        <>
          <Tabs
            label="Step"
            items={[
              ["details", "Details"],
              ["comments", "Comments"],
            ]}
            selected={tab}
            onSelect={setTab}
          />
          {tab === "details" ? (
            <Details detail={detail} item={item} assignment={a} />
          ) : (
            <Comments runId={detail.run.id} itemKey={item.key} />
          )}
        </>
      )}
      {a?.can_reassign && !reassigning && !moved && (
        <div className="hy-cl-sticky">
          <button type="button" className="hy-btn" style={{ width: "100%" }} onClick={() => setReassigning(true)}>
            Reassign
          </button>
        </div>
      )}
    </Drawer>
  );
}
