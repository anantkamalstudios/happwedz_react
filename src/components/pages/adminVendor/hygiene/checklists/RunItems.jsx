// One item (step) of a checklist run: the answer, reading and safe range, reason, comment, photos, kitchen-tablet
// photo details, other proof (video, audio, file, location), references, manager corrections with "Correct the answer",
// the item's corrective actions with "Create corrective action", and "Open step".
// HygieneTrack: POST /runs/:id/corrections { item_key, value | text, reason } -> run detail.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { ITEM_RESULTS, ITEM_TYPES } from "./labels";
import CreateActionDrawer from "./CreateActionDrawer";
import StepDrawer from "./StepDrawer";
import { ItemProofs, ItemReferences, TabletPhotoMeta } from "./Proofs";
import {
  Badge,
  ActionStatusBadge,
  OverdueBadge,
  Alert,
  Drawer,
  Field,
  PhotoStrip,
} from "./common";
import {
  enc,
  useAction,
  serverFields,
  dateTime,
  timeOnly,
  plural,
  rangeText,
} from "./util";

const CORRECTABLE = ["yes_no", "done_not_done", "number", "temperature", "text", "multiple_choice"];
const VALUE_TYPES = ["yes_no", "done_not_done", "multiple_choice"];

const canCorrectItem = (detail, item) =>
  detail.can_correct === true && CORRECTABLE.includes(item.type) && item.answer !== null && !item.answer?.skipped;

function CorrectDrawer({ runId, item, onClose, onSaved }) {
  const byValue = VALUE_TYPES.includes(item.type);
  const [value, setValue] = useState("");
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const [problems, setProblems] = useState({});
  const save = useAction();
  const options =
    item.type === "yes_no"
      ? [
          ["yes", "Yes"],
          ["no", "No"],
        ]
      : item.type === "done_not_done"
        ? [
            ["done", "Done"],
            ["not_done", "Not done"],
          ]
        : (item.choices || []).map((c, i) => [String(i + 1), c.en]);
  const server = serverFields(save.error);
  const errors = { ...server, ...problems };
  const submit = async (e) => {
    e.preventDefault();
    const found = {
      ...(byValue ? (value ? {} : { value: "Enter the corrected answer." }) : text.trim() ? {} : { text: "Enter the corrected answer." }),
      ...(reason.trim().length >= 3 ? {} : { reason: "Enter the reason (at least 3 characters)." }),
    };
    setProblems(found);
    if (Object.keys(found).length) return;
    try {
      const detail = await save.run(() =>
        hygieneApi.post(`runs/${enc(runId)}/corrections`, {
          item_key: item.key,
          ...(byValue ? { value } : { text: text.trim() }),
          reason: reason.trim(),
        })
      );
      onSaved(detail);
      onClose();
    } catch {
      /* shown below */
    }
  };
  const numeric = item.type !== "text";
  return (
    <Drawer title={`Correct the answer: ${item.text?.en}`} closeLabel="Cancel" onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <p className="hy-muted hy-small">
          The original answer stays visible and the score does not change. The correction and its reason are recorded.
        </p>
        <p className="hy-small">Original answer: {item.answer?.display ?? ""}</p>
        {save.error && Object.keys(server).length === 0 && <Alert error={save.error} />}
        {byValue ? (
          <Field id="cl-correct-value" label="Corrected answer" error={errors.value}>
            <select id="cl-correct-value" className="hy-select" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="">Choose the answer</option>
              {options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field
            id="cl-correct-text"
            label="Corrected answer"
            hint={numeric && (item.unit || item.type === "temperature") ? `A number, in ${item.unit || "°C"}.` : undefined}
            error={errors.text || errors.value}
          >
            <input
              id="cl-correct-text"
              className="hy-input"
              inputMode={numeric ? "decimal" : undefined}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
        )}
        <Field id="cl-correct-reason" label="Reason" error={errors.reason}>
          <input
            id="cl-correct-reason"
            className="hy-input"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <div className="hy-cl-actions">
          <button type="submit" className="hy-btn hy-btn-primary" disabled={save.busy}>
            {save.busy ? "Saving…" : "Save correction"}
          </button>
          <button type="button" className="hy-btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Drawer>
  );
}

function ItemCorrections({ detail, item, onDetail }) {
  const [open, setOpen] = useState(false);
  const zone = detail.run.property?.time_zone;
  const list = item.corrections || [];
  const can = canCorrectItem(detail, item);
  if (!list.length && !can) return null;
  return (
    <div className="hy-cl-sub">
      {list.length > 0 && (
        <ol className="hy-list" aria-label={`Corrections of ${item.text?.en}`} style={{ display: "grid", gap: 4 }}>
          {list.map((c) => (
            <li key={c.version} className="hy-cl-correction">
              Corrected to {c.display} by {c.by || "someone"} because “{c.reason}” · {dateTime(c.at, zone)}
            </li>
          ))}
        </ol>
      )}
      {can && (
        <div>
          <button type="button" className="hy-link hy-small" onClick={() => setOpen(true)}>
            Correct the answer
          </button>
        </div>
      )}
      {open && <CorrectDrawer runId={detail.run.id} item={item} onClose={() => setOpen(false)} onSaved={onDetail} />}
    </div>
  );
}

function ItemActions({ detail, item, go }) {
  const [creating, setCreating] = useState(false);
  const mine = (detail.actions || []).filter((a) => a.item_key === item.key);
  const property = detail.run.property;
  const canCreate = detail.can_create_action === true && item.answer !== null && property !== null;
  if (!mine.length && !canCreate) return null;
  return (
    <div className="hy-cl-sub">
      {mine.length > 0 && (
        <ul className="hy-list" aria-label={`Corrective actions of ${item.text?.en}`}>
          {mine.map((a) => (
            <li key={a.id} className="hy-cl-inline hy-small" style={{ padding: "2px 0" }}>
              <button type="button" className="hy-cl-link-btn" onClick={() => go("actions", { id: a.id })}>
                {a.title}
              </button>
              <ActionStatusBadge status={a.status} />
              {a.overdue && <OverdueBadge />}
              <span className="hy-muted">
                {a.status === "verified" || a.status === "closed"
                  ? [a.completed_by_name && `Fixed by ${a.completed_by_name}`, a.verified_by_name && `Verified by ${a.verified_by_name}`]
                      .filter(Boolean)
                      .join(" · ")
                  : a.status === "completed"
                    ? `${a.completed_by_name ? `Fixed by ${a.completed_by_name} · ` : ""}Waiting for a manager's check`
                    : `Owner: ${a.owner_name || "No owner yet"}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canCreate && (
        <div>
          <button type="button" className="hy-link hy-small" onClick={() => setCreating(true)}>
            Create corrective action
          </button>
        </div>
      )}
      {creating && property && (
        <CreateActionDrawer
          source={{
            kind: "item",
            runId: detail.run.id,
            itemKey: item.key,
            propertyId: property.id,
            zone: property.time_zone,
            title: item.text?.en || "",
          }}
          onClose={() => setCreating(false)}
          onCreated={(actionId) => go("actions", { id: actionId })}
        />
      )}
    </div>
  );
}

export function ItemRow({ detail, item, onOpenPhoto, onDetail, onChanged, go, openRun }) {
  const [stepOpen, setStepOpen] = useState(false);
  const zone = detail.run.property?.time_zone;
  const a = item.answer;
  const range = item.type === "number" || item.type === "temperature" ? rangeText(item) : null;
  const result = a?.result ? ITEM_RESULTS[a.result] || [a.result, ""] : null;
  return (
    <li className="hy-cl-item">
      <div className="hy-cl-split" style={{ alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <p className="hy-cl-item-title">
            {item.position}. {item.text?.en}
          </p>
          <p className="hy-muted hy-small">
            {ITEM_TYPES[item.type] || item.type} · {item.mandatory ? "Mandatory" : "Optional"}
            {range ? ` · Safe range: ${range}` : ""}
          </p>
        </div>
        <div className="hy-cl-card-badges">
          {item.critical && <Badge>Critical item</Badge>}
          {result && <Badge tone={result[1]}>{result[0]}</Badge>}
          {!a?.result && a?.critical && <Badge tone="red">Critical</Badge>}
          {!a?.result && !a?.critical && (a?.failed || a?.out_of_range) && (
            <Badge tone="amber">{a.out_of_range ? "Out of range" : "Flagged"}</Badge>
          )}
        </div>
      </div>
      <p className="hy-small hy-cl-wrap">
        {!a ? <span className="hy-muted">Not answered yet</span> : a.skipped ? "Skipped" : a.display}
        {a && !a.skipped && <span className="hy-muted"> · {timeOnly(a.answered_at, zone)}</span>}
      </p>
      {a?.reason && (
        <p className="hy-small hy-cl-wrap">
          <strong>Reason:</strong> {a.reason}
        </p>
      )}
      {a?.comment && (
        <p className="hy-small hy-cl-wrap">
          <strong>Comment:</strong> {a.comment}
        </p>
      )}
      <PhotoStrip photos={item.photos} label={`Photos of ${item.text?.en}`} onOpen={onOpenPhoto} />
      <TabletPhotoMeta photos={item.photos} />
      {(item.media_removed ?? 0) > 0 && (
        <p className="hy-muted hy-small">{plural(item.media_removed, "photo or file", "photos or files")} removed by retention</p>
      )}
      <ItemProofs item={item} />
      <ItemReferences item={item} />
      <ItemCorrections detail={detail} item={item} onDetail={onDetail} />
      <ItemActions detail={detail} item={item} go={go} />
      <div>
        <button type="button" className="hy-btn hy-btn-sm" onClick={() => setStepOpen(true)}>
          Open step
        </button>
      </div>
      {stepOpen && (
        <StepDrawer
          detail={detail}
          item={item}
          onClose={() => setStepOpen(false)}
          onChanged={onChanged}
          openRun={openRun}
        />
      )}
    </li>
  );
}
