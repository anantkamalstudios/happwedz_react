// The item editor (HygieneTrack sops/item-editor.tsx): Type, Text in English / Hindi / Marathi, Help text, expected
// answer, allowed range + unit + critical range, number of photos, choices, Proof required, Evidence, Mandatory,
// Critical, Batch label, "If the item fails" (reason / photo), scoring weight, points, Assign to, references and a live
// WhatsApp preview. Checked with the API's rules before it goes back to the builder; nothing is saved until
// "Save draft" (references are the exception: they are saved at once on a saved draft).
import React, { useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import HygieneImage from "../shared/HygieneImage";
import AssigneePicker from "./AssigneePicker";
import WhatsappPreview from "./WhatsappPreview";
import {
  canFail,
  changeType,
  enc,
  errText,
  EVIDENCE_LABELS,
  EVIDENCE_RULES,
  EXPECTED_FOR,
  EXPECTED_LABELS,
  ITEM_TYPE_LABELS,
  ITEM_TYPES,
  itemProblems,
  numberText,
  OWN_EVIDENCE,
  OWN_PROOF,
  parseNumber,
  PROBLEMS,
  PROOF_KINDS,
  PROOF_LABELS,
  REFERENCE_ACCEPT,
  REFERENCE_LABELS,
  REFERENCE_LIMITS,
  REFERENCE_ICONS,
  useAction,
} from "./sopShared";
import { Alert, Btn, Check, Select, Sheet, TextArea, TextInput } from "./sopUi";

const NUMBER_FIELDS = ["range_min", "range_max", "critical_min", "critical_max"];
const NUMBER_LABELS = {
  range_min: "Minimum",
  range_max: "Maximum",
  critical_min: "Critical Below",
  critical_max: "Critical Above",
};
const FILE_KINDS = ["photo", "video", "audio", "file"];

export function sizeText(bytes) {
  if (bytes == null) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** An item's references: added to a saved draft's item at once (their own requests). */
function References({ sopId, versionId, itemKey, references, onDetail }) {
  const inputs = useRef({});
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState(null);
  const add = useAction(async ({ kind, file, noteText }) => {
    const q = new URLSearchParams({ kind });
    if (file?.name) q.set("name", file.name.slice(0, 200));
    const path = `sops/${enc(sopId)}/versions/${enc(versionId)}/items/${enc(itemKey)}/references?${q.toString()}`;
    return file ? hygieneApi.upload(path, file) : hygieneApi.post(path, { note_text: noteText || "" });
  });
  const remove = useAction((referenceId) =>
    hygieneApi.del(`sops/${enc(sopId)}/versions/${enc(versionId)}/references/${enc(referenceId)}`)
  );
  const busy = add.busy || remove.busy;
  const full = references.length >= REFERENCE_LIMITS.perItem;
  const sorted = [...references].sort((a, b) => a.position - b.position);

  const send = async (input) => {
    if (!versionId) return;
    setProblem(null);
    const r = await add.run(input);
    if (r.ok) {
      setWriting(false);
      setNote("");
      onDetail(r.data);
    } else setProblem(errText(r.error));
  };

  return (
    <section className="hy-sop-fieldset">
      <p className="hy-sop-legend" style={{ marginBottom: 2 }}>
        References
      </p>
      <p className="hy-sop-hint" style={{ marginTop: 0, marginBottom: 8 }}>
        Shown on WhatsApp just before this question. Up to 20 per item and 32 MB in total; videos and audio up to 16 MB,
        files up to 25 MB.
      </p>
      {versionId ? (
        <div className="hy-sop-tiles">
          {["photo", "video", "audio", "note", "file"].map((kind) => (
            <button
              key={kind}
              type="button"
              className="hy-sop-tile"
              disabled={busy || full}
              aria-label={`Add a reference: ${REFERENCE_LABELS[kind]}`}
              onClick={() => (kind === "note" ? setWriting(true) : inputs.current[kind]?.click())}
            >
              <span aria-hidden="true" style={{ fontSize: 20 }}>
                {REFERENCE_ICONS[kind]}
              </span>
              {REFERENCE_LABELS[kind]}
            </button>
          ))}
          {FILE_KINDS.map((kind) => (
            <input
              key={kind}
              ref={(el) => {
                inputs.current[kind] = el;
              }}
              type="file"
              accept={REFERENCE_ACCEPT[kind]}
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) send({ kind, file });
              }}
            />
          ))}
        </div>
      ) : (
        <p className="hy-muted hy-small">Save the draft with this item first, then add references.</p>
      )}
      {full && versionId ? <p className="hy-sop-hint">This item has 20 references, the most it can have.</p> : null}
      {writing && versionId ? (
        <div style={{ marginTop: 10 }}>
          <TextArea label="Note" rows={3} maxLength={REFERENCE_LIMITS.note} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="hy-sop-inline">
            <Btn variant="primary" busy={add.busy} disabled={!note.trim()} onClick={() => send({ kind: "note", noteText: note })}>
              Add note
            </Btn>
            <Btn
              onClick={() => {
                setWriting(false);
                setNote("");
              }}
            >
              Cancel
            </Btn>
          </div>
        </div>
      ) : null}
      {add.busy ? <p className="hy-muted hy-small">Adding the reference…</p> : null}
      {problem ? <Alert>{problem}</Alert> : null}
      {sorted.length === 0 ? (
        <p className="hy-muted hy-small" style={{ marginTop: 8 }}>
          No references yet.
        </p>
      ) : (
        <ol className="hy-sop-list" style={{ marginTop: 8 }}>
          {sorted.map((r, i) => (
            <li key={r.id} style={{ alignItems: "center", flexWrap: "nowrap" }}>
              {r.kind === "photo" ? (
                <HygieneImage
                  src={`sops/${enc(sopId)}/references/${enc(r.id)}/file`}
                  alt={`Reference photo ${i + 1}`}
                  style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }}
                />
              ) : (
                <span aria-hidden="true" style={{ fontSize: 24, width: 56, textAlign: "center" }}>
                  {REFERENCE_ICONS[r.kind]}
                </span>
              )}
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{REFERENCE_LABELS[r.kind]}</span>
                {r.kind === "note" ? (
                  <span className="hy-small" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {r.note_text}
                  </span>
                ) : (
                  <span className="hy-muted" style={{ fontSize: 12, wordBreak: "break-all" }}>
                    {[r.file_name, sizeText(r.size_bytes)].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              {versionId ? (
                <Btn
                  small
                  disabled={busy}
                  aria-label={`Remove reference ${i + 1}`}
                  onClick={async () => {
                    setProblem(null);
                    const res = await remove.run(r.id);
                    if (res.ok) onDetail(res.data);
                    else setProblem(errText(res.error));
                  }}
                >
                  Remove
                </Btn>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function ItemEditor({ initial, isNew, number, total, serverErrors = {}, onApply, onClose, assignee, references }) {
  const [item, setItem] = useState(initial);
  const [numbers, setNumbers] = useState(() => ({
    range_min: numberText(initial.range_min),
    range_max: numberText(initial.range_max),
    critical_min: numberText(initial.critical_min),
    critical_max: numberText(initial.critical_max),
  }));
  const [weightText, setWeightText] = useState(String(initial.weight));
  const [pointsText, setPointsText] = useState(String(initial.points ?? 0));
  const [problems, setProblems] = useState({});
  const [language, setLanguage] = useState("en");

  const set = (patch) => setItem((v) => ({ ...v, ...patch }));

  const parsed = () => {
    const bad = [];
    const value = { ...item };
    for (const f of NUMBER_FIELDS) {
      const n = parseNumber(numbers[f]);
      if (Number.isNaN(n)) bad.push(f);
      value[f] = n == null || Number.isNaN(n) ? null : n;
    }
    const w = parseNumber(weightText);
    const badWeight = w == null || Number.isNaN(w);
    value.weight = badWeight ? Number.NaN : w;
    const p = pointsText.trim() === "" ? 0 : parseNumber(pointsText);
    const badPoints = p == null || Number.isNaN(p) || !Number.isInteger(p) || p < 0 || p > 100;
    value.points = badPoints ? 0 : p;
    return { value, bad, badWeight, badPoints };
  };
  const { value: current } = parsed();
  const preview = { ...current, weight: Number.isNaN(current.weight) ? 1 : current.weight };
  const numeric = item.type === "number" || item.type === "temperature";
  const choice = EXPECTED_FOR[item.type];
  const fails = canFail(preview);
  const errors = { ...serverErrors, ...problems };

  const submit = (e) => {
    e.preventDefault();
    const { value, bad, badWeight, badPoints } = parsed();
    const found = {};
    for (const f of bad) found[f] = PROBLEMS.number;
    if (badWeight) found.weight = PROBLEMS.weight;
    if (badPoints) found.points = PROBLEMS.points;
    for (const [path, key] of Object.entries(itemProblems(Number.isNaN(value.weight) ? { ...value, weight: 1 } : value))) {
      if (!(path in found)) found[path] = PROBLEMS[key];
    }
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    onApply(value);
  };

  const numberField = (f) => (
    <TextInput
      key={f}
      label={NUMBER_LABELS[f]}
      inputMode="decimal"
      value={numbers[f]}
      error={errors[f]}
      onChange={(e) => setNumbers((n) => ({ ...n, [f]: e.target.value }))}
    />
  );

  const setChoice = (i, patch) => {
    const choices = [...(item.choices || [])];
    choices[i] = { ...choices[i], ...patch };
    set({ choices });
  };

  return (
    <Sheet
      title={isNew ? "Add An Item" : `Edit Item ${number}`}
      onClose={onClose}
      wide
      footer={
        <>
          <Btn variant="primary" type="submit" form="hy-sop-item-form">
            {isNew ? "Add Item" : "Done"}
          </Btn>
          <Btn onClick={onClose}>Cancel</Btn>
        </>
      }
    >
      <form id="hy-sop-item-form" onSubmit={submit} noValidate>
        {Object.keys(errors).length > 0 ? <Alert>Some fields need a change. See the messages below.</Alert> : null}
        <Select
          label="Item Type"
          value={item.type}
          onChange={(e) => {
            const type = e.target.value;
            setItem((v) => changeType(v, type));
            setNumbers({ range_min: "", range_max: "", critical_min: "", critical_max: "" });
            setProblems({});
          }}
        >
          {ITEM_TYPES.map((t) => (
            <option key={t} value={t}>
              {ITEM_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>

        <fieldset className="hy-sop-fieldset">
          <legend className="hy-sop-legend">Text</legend>
          <TextInput
            label="Text (English)"
            value={item.text.en}
            maxLength={400}
            error={errors["text.en"]}
            onChange={(e) => set({ text: { ...item.text, en: e.target.value } })}
          />
          <TextInput
            label="Text (Hindi)"
            hint="Sent to staff whose language is Hindi. Without it they get the English text."
            lang="hi"
            value={item.text.hi || ""}
            maxLength={400}
            error={errors["text.hi"]}
            onChange={(e) => set({ text: { ...item.text, hi: e.target.value } })}
          />
          <TextInput
            label="Text (Marathi)"
            hint="Sent to staff whose language is Marathi. Without it they get the Hindi text, or the English text when there is no Hindi."
            lang="mr"
            value={item.text.mr || ""}
            maxLength={400}
            error={errors["text.mr"]}
            onChange={(e) => set({ text: { ...item.text, mr: e.target.value } })}
          />
          <TextInput
            label="Help text (English)"
            hint="Optional. Shown with the question."
            value={item.help.en || ""}
            maxLength={600}
            error={errors["help.en"]}
            onChange={(e) => set({ help: { ...item.help, en: e.target.value } })}
          />
          <TextInput
            label="Help text (Hindi)"
            lang="hi"
            value={item.help.hi || ""}
            maxLength={600}
            error={errors["help.hi"]}
            onChange={(e) => set({ help: { ...item.help, hi: e.target.value } })}
          />
          <TextInput
            label="Help text (Marathi)"
            lang="mr"
            value={item.help.mr || ""}
            maxLength={600}
            error={errors["help.mr"]}
            onChange={(e) => set({ help: { ...item.help, mr: e.target.value } })}
          />
        </fieldset>

        {choice ? (
          <Select
            label="Expected Answer"
            hint="Any other answer is a failed item."
            value={item.expected_answer || ""}
            error={errors.expected_answer}
            onChange={(e) => set({ expected_answer: e.target.value || null })}
          >
            <option value="">None (The Item Cannot Fail)</option>
            {choice.map((a) => (
              <option key={a} value={a}>
                {EXPECTED_LABELS[a]}
              </option>
            ))}
          </Select>
        ) : null}

        {numeric ? (
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Allowed Range (safe range)</legend>
            <p className="hy-sop-hint" style={{ marginTop: 0 }}>
              A reading outside the range is out of range. Leave a side empty for no limit on that side.
            </p>
            {item.type === "number" ? (
              <TextInput
                label="Unit"
                hint="Optional, e.g. %, ppm, ₹."
                value={item.unit || ""}
                maxLength={20}
                error={errors.unit}
                onChange={(e) => set({ unit: e.target.value })}
              />
            ) : (
              <p className="hy-small">Unit: °C</p>
            )}
            <div className="hy-sop-two">
              {numberField("range_min")}
              {numberField("range_max")}
            </div>
            <p className="hy-sop-hint" style={{ marginTop: 0 }}>
              Optional. A reading beyond these is critical and escalates at once.
            </p>
            <div className="hy-sop-two">
              {numberField("critical_min")}
              {numberField("critical_max")}
            </div>
          </fieldset>
        ) : null}

        {item.type === "photos" ? (
          <Select
            label="Most Photos"
            value={String(item.max_photos ?? 3)}
            error={errors.max_photos}
            onChange={(e) => set({ max_photos: Number(e.target.value) })}
          >
            {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        ) : null}

        {item.type === "multiple_choice" ? (
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Choices</legend>
            <p className="hy-sop-hint" style={{ marginTop: 0 }}>
              2 to 10 choices of at most 20 characters. Up to 3 are buttons; more are numbered.
            </p>
            {(item.choices || []).map((ch, i) => (
              <div key={i} className="hy-sop-box">
                <TextInput
                  label={`Choice ${i + 1} (English)`}
                  value={ch.en}
                  maxLength={30}
                  error={errors[`choices.${i}.en`]}
                  onChange={(e) => setChoice(i, { en: e.target.value })}
                />
                <TextInput
                  label={`Choice ${i + 1} (Hindi)`}
                  lang="hi"
                  value={ch.hi || ""}
                  maxLength={30}
                  error={errors[`choices.${i}.hi`]}
                  onChange={(e) => setChoice(i, { hi: e.target.value })}
                />
                <TextInput
                  label={`Choice ${i + 1} (Marathi)`}
                  lang="mr"
                  value={ch.mr || ""}
                  maxLength={30}
                  error={errors[`choices.${i}.mr`]}
                  onChange={(e) => setChoice(i, { mr: e.target.value })}
                />
                <Btn
                  small
                  disabled={(item.choices || []).length <= 2}
                  aria-label={`Remove choice ${i + 1}`}
                  onClick={() => set({ choices: (item.choices || []).filter((_, j) => j !== i) })}
                >
                  Remove Choice
                </Btn>
              </div>
            ))}
            {errors.choices ? <div className="hy-field-error">{errors.choices}</div> : null}
            <Btn
              small
              disabled={(item.choices || []).length >= 10}
              onClick={() => set({ choices: [...(item.choices || []), { en: "", hi: null, mr: null }] })}
            >
              Add A Choice
            </Btn>
          </fieldset>
        ) : null}

        <fieldset className="hy-sop-fieldset">
          <legend className="hy-sop-legend">Proof Required</legend>
          <p className="hy-sop-hint" style={{ marginTop: 0, marginBottom: 8 }}>
            Asked on WhatsApp after the answer, one by one in this order. Geo-fence checks the location against the
            property's map pin and radius (without a pin it works like Geo tag).
          </p>
          <div className="hy-sop-pills">
            {PROOF_KINDS.map((kind) => {
              const own = (OWN_PROOF[item.type] || []).includes(kind);
              const on = (item.proof_requirements || []).includes(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={on}
                  disabled={own}
                  className={`hy-sop-pill ${on ? "is-on" : ""}`}
                  onClick={() => {
                    const list = new Set(item.proof_requirements || []);
                    if (on) list.delete(kind);
                    else list.add(kind);
                    set({ proof_requirements: PROOF_KINDS.filter((k) => list.has(k)) });
                  }}
                >
                  {on ? "✓ " : ""}
                  {PROOF_LABELS[kind]}
                </button>
              );
            })}
          </div>
          {errors.proof_requirements ? <div className="hy-field-error">{errors.proof_requirements}</div> : null}
        </fieldset>

        <Select
          label="Evidence"
          hint="Needed before the item counts as done."
          value={item.evidence_rule || ""}
          error={errors.evidence_rule}
          onChange={(e) => set({ evidence_rule: e.target.value || null })}
        >
          <option value="">No Evidence</option>
          {EVIDENCE_RULES.filter((r) => OWN_EVIDENCE[item.type] !== r).map((r) => (
            <option key={r} value={r}>
              {EVIDENCE_LABELS[r]}
            </option>
          ))}
        </Select>

        <fieldset className="hy-sop-fieldset">
          <legend className="hy-sop-legend">Rules</legend>
          <Check
            label="Mandatory"
            hint="A mandatory item cannot be skipped."
            checked={item.mandatory}
            onChange={(on) => set({ mandatory: on })}
          />
          <Check
            label="Critical"
            hint={fails ? "If this item fails, the Department Head and GM are alerted at once." : "Set the expected answer or a range first."}
            checked={item.critical}
            disabled={!fails && !item.critical}
            onChange={(on) => set({ critical: on })}
            error={errors.critical}
          />
          {item.type === "text" ? (
            <Check
              label="Batch Label"
              hint="The answer names the batch (for example Dal makhani 11:30). Follow-up checks show it, and a reheating log refuses a batch already reheated."
              checked={!!item.batch_label}
              onChange={(on) => set({ batch_label: on })}
              error={errors.batch_label}
            />
          ) : errors.batch_label ? (
            <div className="hy-field-error">{errors.batch_label}</div>
          ) : null}
        </fieldset>

        <fieldset className="hy-sop-fieldset">
          <legend className="hy-sop-legend">If the item fails or is out of range</legend>
          <p className="hy-sop-hint" style={{ marginTop: 0 }}>
            {fails ? "Ask for these before the next question." : "Set the expected answer or a range first."}
          </p>
          <Check
            label="Require a reason"
            checked={item.on_fail.reason}
            disabled={!fails && !item.on_fail.reason}
            onChange={(on) => set({ on_fail: { ...item.on_fail, reason: on } })}
          />
          <Check
            label="Require A Photo"
            checked={item.on_fail.photo}
            disabled={!fails && !item.on_fail.photo}
            onChange={(on) => set({ on_fail: { ...item.on_fail, photo: on } })}
            error={errors.on_fail}
          />
        </fieldset>

        <TextInput
          label="Scoring Weight"
          hint="A whole number from 1 to 100; 1 if you are not sure."
          inputMode="numeric"
          value={weightText}
          error={errors.weight}
          onChange={(e) => setWeightText(e.target.value)}
        />

        <div className="hy-field">
          <label className="hy-label" htmlFor="hy-sop-points">
            Points On Completion
          </label>
          <div className="hy-sop-inline" style={{ flexWrap: "nowrap" }}>
            <Btn
              aria-label="One point less"
              disabled={(current.points || 0) <= 0}
              onClick={() => setPointsText(String(Math.max(0, (current.points || 0) - 1)))}
            >
              −
            </Btn>
            <input
              id="hy-sop-points"
              className="hy-input"
              style={{ width: 90 }}
              inputMode="numeric"
              value={pointsText}
              onChange={(e) => setPointsText(e.target.value)}
            />
            <Btn
              aria-label="One point more"
              disabled={(current.points || 0) >= 100}
              onClick={() => setPointsText(String(Math.min(100, (current.points || 0) + 1)))}
            >
              +
            </Btn>
          </div>
          <div className="hy-sop-hint">Earned when this item is done on time and not failed. 0 to 100; 0 means no points.</div>
          {errors.points ? <div className="hy-field-error">{errors.points}</div> : null}
        </div>

        {assignee ? (
          <AssigneePicker
            label="Assign To"
            hint="Optional. Only this person gets this item on WhatsApp, at schedules of a property where they work. Otherwise the schedule's person gets it."
            value={item.assignee_employee_id || null}
            onChange={(id) => set({ assignee_employee_id: id })}
            propertyIds={assignee.propertyIds}
            noneLabel="The Schedule's Person"
            error={errors.assignee_employee_id}
          />
        ) : null}

        {references ? (
          <References
            sopId={references.sopId}
            versionId={references.versionId}
            itemKey={item.key}
            references={references.items}
            onDetail={references.onDetail}
          />
        ) : null}

        <section style={{ marginTop: 12 }}>
          <fieldset className="hy-sop-fieldset">
            <legend className="hy-sop-legend">Preview language</legend>
            <div className="hy-sop-inline" style={{ gap: 16 }}>
              {[
                ["en", "English"],
                ["hi", "Hindi"],
                ["mr", "Marathi"],
              ].map(([l, name]) => (
                <label key={l} className="hy-sop-check" style={{ minHeight: 32 }}>
                  <input type="radio" name="hy-sop-preview-lang" checked={language === l} onChange={() => setLanguage(l)} />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <WhatsappPreview item={preview} number={number} total={total} language={language} references={references?.items || []} />
        </section>
      </form>
    </Sheet>
  );
}
