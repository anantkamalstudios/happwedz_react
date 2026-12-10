// "Start a log" for someone: a published log staff can start, a person of its venues, the venue when they share
// more than one, and for a reheating log "Allow a second reheat". The person gets it on WhatsApp at once.
// HygieneTrack: GET /logs/startable, GET /schedules/options, POST /logs/start.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  Loading,
  ErrorBox,
  Empty,
  Alert,
  Success,
  Drawer,
  Field,
} from "./common";
import {
  useLoad,
  useAction,
  serverFields,
} from "./util";

function Form({ onClose, openRun, go }) {
  const logs = useLoad(() => hygieneApi.get("logs/startable"), "startable");
  const options = useLoad(() => hygieneApi.get("schedules/options"), "options");
  const start = useAction();
  const [sopId, setSopId] = useState("");
  const [personId, setPersonId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [allow, setAllow] = useState(false);
  const [problems, setProblems] = useState({});
  const [started, setStarted] = useState(null);

  if ((logs.loading && !logs.data) || (options.loading && !options.data)) return <Loading />;
  if (logs.error || options.error) {
    return (
      <ErrorBox
        error={logs.error || options.error}
        onRetry={() => {
          logs.reload();
          options.reload();
        }}
      />
    );
  }
  const startable = logs.data?.logs || [];
  if (startable.length === 0) {
    return (
      <Empty
        title="No log to start yet"
        body="In a checklist (SOP), switch on Started by staff and publish it, or copy a log from the library (receiving, cooking, cooling …)."
        action={{ label: "Open SOPs", onClick: () => go("sops") }}
      />
    );
  }
  const opts = options.data || { employees: [], properties: [] };
  const log = startable.find((l) => l.id === sopId) || null;
  const people = (opts.employees || []).filter(
    (e) => !log || (e.property_ids || []).some((p) => log.property_ids.includes(p))
  );
  const person = (opts.employees || []).find((e) => e.id === personId) || null;
  const shared = (opts.properties || []).filter(
    (p) => log && person && log.property_ids.includes(p.id) && person.property_ids.includes(p.id)
  );
  const server = serverFields(start.error);
  const errors = { ...server, ...problems };

  if (started) {
    return (
      <div>
        <Success>Started. {started.name} gets it on WhatsApp now.</Success>
        <div className="hy-cl-actions">
          <button type="button" className="hy-btn hy-btn-primary" onClick={() => openRun(started.runId)}>
            Open the log
          </button>
          <button
            type="button"
            className="hy-btn"
            onClick={() => {
              setStarted(null);
              setSopId("");
              setAllow(false);
              setPersonId("");
            }}
          >
            Start another
          </button>
        </div>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!log) found.sop_id = "Choose the log.";
    if (!person) found.employee_id = "Choose the person.";
    if (shared.length > 1 && !propertyId) found.property_id = "Choose the venue.";
    setProblems(found);
    if (Object.keys(found).length || !log || !person) return;
    try {
      const out = await start.run(() =>
        hygieneApi.post("logs/start", {
          sop_id: log.id,
          employee_id: person.id,
          property_id: shared.length > 1 ? propertyId : null,
          allow_second_reheat: Boolean(log.reheat_once && allow),
        })
      );
      setStarted({ runId: out.run_id, name: person.full_name });
    } catch {
      /* shown below */
    }
  };

  return (
    <form noValidate onSubmit={submit}>
      <p className="hy-muted hy-small">
        The person gets it on WhatsApp now, like a due checklist. WhatsApp messaging powered by WAPZIO.
      </p>
      <Field id="cl-log-sop" label="Log" error={errors.sop_id}>
        <select
          id="cl-log-sop"
          className="hy-select"
          value={sopId}
          onChange={(e) => {
            setSopId(e.target.value);
            setPropertyId("");
            setAllow(false);
          }}
        >
          <option value="">Choose a log</option>
          {startable.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="cl-log-person"
        label="Person"
        hint={log && people.length === 0 ? "Nobody in your team works at a venue of this log." : undefined}
        error={errors.employee_id}
      >
        <select
          id="cl-log-person"
          className="hy-select"
          value={personId}
          onChange={(e) => {
            setPersonId(e.target.value);
            setPropertyId("");
          }}
        >
          <option value="">Choose a person</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.whatsapp_status === "active" ? p.full_name : `${p.full_name} (WhatsApp not active)`}
            </option>
          ))}
        </select>
      </Field>
      {shared.length > 1 && (
        <Field id="cl-log-property" label="Venue" error={errors.property_id}>
          <select
            id="cl-log-property"
            className="hy-select"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
          >
            <option value="">Choose a venue</option>
            {shared.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {log?.reheat_once && (
        <>
          <label className="hy-cl-check">
            <input type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} />
            Allow a second reheat of this batch
          </label>
          <p className="hy-cl-check-note">
            Only after you have checked the food yourself: FSSAI allows high-risk food to be reheated once. Your name
            is recorded on the log.
          </p>
        </>
      )}
      {start.error && Object.keys(server).length === 0 && <Alert error={start.error} />}
      <div className="hy-cl-actions">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={start.busy}>
          {start.busy ? "Starting…" : "Start and send"}
        </button>
        <button type="button" className="hy-btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function StartLogDrawer({ onClose, openRun, go }) {
  return (
    <Drawer title="Start a log for someone" onClose={onClose}>
      <Form onClose={onClose} openRun={openRun} go={go} />
    </Drawer>
  );
}
