// Settings → FSSAI self-audit (HygieneTrack score, /score). Per venue: the
// current grade (latest completed self-audit) with what to fix first; start a
// self-audit over a period (filled from the records, each answer with its
// reason); the questions by group, change any answer with a note, fill again
// from the records, finish → grade; recompute a completed one with the current
// settings; earlier self-audits; the score settings.
import React, { useState } from "react";
import {
  hygieneApi,
  useLoad,
  useAction,
  Loaded,
  Alert,
  Success,
  PageHead,
  Field,
  Toggle,
  PropertySelect,
  useProperties,
  errorText,
  fmtDay,
  fmtDateTime,
  ErrorBox,
  Loading,
} from "./common";
import { reasonText } from "./audit/reasons";
import "./audit/audit.css";

const ANSWERS = ["C", "PC", "NC", "NA"];
const ANSWER_NAME = { C: "Compliance", PC: "Partial compliance", NC: "Non-compliance", NA: "Not applicable" };
const ANSWER_TONE = { C: "hy-badge-green", PC: "hy-badge-amber", NC: "hy-badge-red", NA: "" };
const PERIOD_DAYS = [7, 30, 90, 180, 365];
const DEFAULT_PERIOD_DAYS = 30;
const PARTIAL_FACTORS = [
  { value: "0", label: "None" },
  { value: "0.25", label: "A quarter" },
  { value: "0.5", label: "Half (default)" },
  { value: "0.75", label: "Three quarters" },
  { value: "1", label: "All" },
];
const FIX_LABEL = {
  documents: "Fix it in Licence & documents",
  registers: "Fix it in Registers",
  inspections: "Fix it in Inspections & notices",
  checklists: "Fix it in Checklists",
  people: "Fix it in Staff",
  self_audit: "Open the self-audit",
};

const enc = encodeURIComponent;
const day = (d) => (d ? fmtDay(d) : "—");
const at = (iso) => (iso ? fmtDateTime(iso) : "—");
const plural = (n, one, other) => `${n} ${n === 1 ? one : other}`;
const periodLabel = (d) => (d === 365 ? "Last 12 months" : `Last ${plural(d, "day", "days")}`);
const scoreOf = (scaled, total) => `${scaled} of ${total}`;
const why = (r) => reasonText(r, day);

function GradeBadge({ grade }) {
  if (!grade) return <span className="hy-badge hy-badge-red">Non-compliance</span>;
  const tone = grade === "A+" || grade === "A" ? "hy-badge-green" : grade === "B" ? "hy-badge-amber" : "";
  return <span className={`hy-badge ${tone}`}>Grade {grade}</span>;
}

function AnswerBadge({ answer }) {
  if (!answer) return <span className="hy-badge hy-badge-amber">Needs your answer</span>;
  return <span className={`hy-badge ${ANSWER_TONE[answer]}`}>{ANSWER_NAME[answer]} ({answer})</span>;
}

/** Where a question is fixed, inside HappyWedz. */
function useFix(go, open) {
  return (area, tab) => {
    switch (area) {
      case "documents":
        return open("documents");
      case "registers":
        return open("registers", tab ? { tab } : {});
      case "inspections":
        return open("inspections");
      case "people":
        return go("people");
      case "self_audit":
        return open("self-audit");
      default:
        return go("checklists");
    }
  };
}

function RiskList({ risks, fix }) {
  return (
    <ol className="hy-list">
      {risks.map((r) => (
        <li key={r.number} className="hy-set-item" style={{ display: "block" }}>
          <div className="hy-set-inline">
            <strong>
              Q{r.number}
              {r.priority ? <span className="hy-set-star" title="Priority question"> ★</span> : null}
            </strong>
            <AnswerBadge answer={r.answer} />
          </div>
          <div style={{ marginTop: 4 }}>{r.text}</div>
          {r.reason ? <div className="hy-set-item-meta">{why(r.reason)}</div> : null}
          {r.fix ? <div className="hy-set-item-meta">How to fix: {r.fix}</div> : null}
          <button type="button" className="hy-link hy-small" style={{ marginTop: 4 }} onClick={() => fix(r.fix_area, r.fix_tab)}>
            {FIX_LABEL[r.fix_area] || "Fix it"}
          </button>
        </li>
      ))}
    </ol>
  );
}

function priorityFailedText(list) {
  return `A priority question failed (${list.map((n) => `Q${n}`).join(", ")}): that means Non-compliance whatever the total.`;
}

function LiveCard({ live, fix }) {
  return (
    <section className="hy-card">
      <h3 className="hy-set-h3">Current grade</h3>
      <div className="hy-set-inline">
        <GradeBadge grade={live.grade} />
        <span className="hy-stat">{scoreOf(live.scaled, live.set_total)}</span>
        <span className="hy-muted hy-small">{live.label}</span>
      </div>
      <p className="hy-muted hy-small" style={{ margin: "8px 0 0" }}>
        {live.earned} of {live.applicable_max} points on the questions that apply
        {live.applicable_max < live.set_total
          ? " Not applicable questions are left out: the grade bands are scaled to the points that apply."
          : ""}
      </p>
      <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>
        {live.kind === "recomputed"
          ? `Recomputed on ${at(live.created_at)} with the current settings`
          : `From the self-audit completed on ${at(live.created_at)}`}
      </p>
      {live.priority_failed?.length ? <Alert>{priorityFailedText(live.priority_failed)}</Alert> : null}
      <h4 className="hy-set-h4">Fix these first</h4>
      {live.risks.length === 0 ? (
        <p className="hy-muted hy-small">Every question is compliant or not applicable.</p>
      ) : (
        <RiskList risks={live.risks} fix={fix} />
      )}
    </section>
  );
}

function StartForm({ propertyId, onStarted }) {
  const [run, busy, error] = useAction();
  const [days, setDays] = useState(DEFAULT_PERIOD_DAYS);
  const submit = async (e) => {
    e.preventDefault();
    try {
      const audit = await run(() => hygieneApi.post(`score/properties/${enc(propertyId)}/audits`, { period_days: days }));
      onStarted(audit.id);
    } catch {
      /* shown below */
    }
  };
  return (
    <section className="hy-card">
      <h3 className="hy-set-h3">Start a self-audit</h3>
      <p className="hy-muted hy-small">
        The answers are filled from the records of the period you choose. Nothing is guessed: what the records cannot
        answer waits for you.
      </p>
      <form onSubmit={submit} noValidate className="hy-set-audit-start">
        <Field label="Period" htmlFor="audit-period">
          <select id="audit-period" className="hy-select" value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            {PERIOD_DAYS.map((d) => (
              <option key={d} value={d}>{periodLabel(d)}</option>
            ))}
          </select>
        </Field>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Reading your records…" : "Start the self-audit"}
        </button>
      </form>
      {error ? <Alert>{errorText(error)}</Alert> : null}
    </section>
  );
}

function OverrideForm({ auditId, question, onDone, onSaved }) {
  const [run, busy, error] = useAction();
  const [answer, setAnswer] = useState(question.override_answer);
  const [note, setNote] = useState(question.override_note || "");
  const id = `q${question.number}`;
  const save = async (body) => {
    try {
      const audit = await run(() => hygieneApi.put(`score/audits/${enc(auditId)}/answers/${question.number}`, body));
      onSaved(audit);
      onDone();
    } catch {
      /* shown below */
    }
  };
  const submit = (e) => {
    e.preventDefault();
    if (!answer) return;
    save({ answer, note: note.trim() });
  };
  return (
    <form onSubmit={submit} noValidate className="hy-set-audit-override">
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="hy-label">Answer</legend>
        <div className="hy-set-audit-answers">
          {ANSWERS.map((a) => (
            <label key={a} className={`hy-set-audit-answer ${answer === a ? "is-on" : ""}`}>
              <input type="radio" name={`${id}-answer`} value={a} checked={answer === a} onChange={() => setAnswer(a)} />
              {ANSWER_NAME[a]} ({a})
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        label="Why (required)"
        htmlFor={`${id}-note`}
        hint="For example: checked on the walk-round, the report is in the office file."
      >
        <textarea
          id={`${id}-note`}
          rows={2}
          maxLength={1000}
          className="hy-textarea"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {error ? <Alert>{errorText(error)}</Alert> : null}
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy || !answer || note.trim().length < 3}>
          Save the answer
        </button>
        <button type="button" className="hy-btn" onClick={onDone}>Cancel</button>
        {question.override_answer ? (
          <button type="button" className="hy-btn" disabled={busy} onClick={() => save({ answer: null, note: null })}>
            Use the answer from the records
          </button>
        ) : null}
      </div>
    </form>
  );
}

function QuestionCard({ auditId, q, editable, onSaved }) {
  const [editing, setEditing] = useState(false);
  return (
    <li className="hy-set-item" style={{ display: "block" }}>
      <div className="hy-set-inline">
        <strong>Q{q.number}</strong>
        {q.priority ? (
          <span className="hy-badge hy-badge-amber">★ Priority · {q.points} points</span>
        ) : (
          <span className="hy-muted hy-small">{plural(q.points, "point", "points")}</span>
        )}
        <AnswerBadge answer={q.answer} />
      </div>
      <p style={{ margin: "6px 0 0" }}>{q.text}</p>
      {q.hint ? <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>{q.hint}</p> : null}
      {q.source === "override" ? (
        <div className="hy-muted hy-small" style={{ marginTop: 4 }}>
          <div>
            <strong style={{ color: "var(--hy-ink)" }}>Your answer</strong> · Note: {q.override_note || ""}
          </div>
          <div>Changed by {q.overridden_by || "—"} on {at(q.overridden_at)}</div>
          {q.auto_answer ? <div>The records said {ANSWER_NAME[q.auto_answer]}.</div> : null}
          {q.auto_reason ? <div>{why(q.auto_reason)}</div> : null}
        </div>
      ) : q.auto_reason ? (
        <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>
          {q.auto_answer ? <strong style={{ color: "var(--hy-ink)" }}>From the records · </strong> : null}
          {why(q.auto_reason)}
        </p>
      ) : null}
      {q.answer === "NC" || q.answer === "PC" ? (
        <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>How to fix: {q.fix}</p>
      ) : null}
      {editable ? (
        editing ? (
          <OverrideForm auditId={auditId} question={q} onDone={() => setEditing(false)} onSaved={onSaved} />
        ) : (
          <button
            type="button"
            className="hy-btn hy-btn-sm"
            style={{ marginTop: 8 }}
            aria-label={`Change the answer to Q${q.number}`}
            onClick={() => setEditing(true)}
          >
            Change the answer
          </button>
        )
      ) : null}
    </li>
  );
}

function AuditView({ id, onBack, fix }) {
  const q = useLoad(() => hygieneApi.get(`score/audits/${enc(id)}`), [id]);
  const [run, busy, error] = useAction();
  const [busyWhat, setBusyWhat] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const back = (
    <button type="button" className="hy-link hy-small" style={{ marginBottom: 10 }} onClick={onBack}>
      ‹ Back to the current grade
    </button>
  );
  if (q.loading && q.data === undefined) return (<>{back}<Loading /></>);
  if (q.error && q.data === undefined) return (<>{back}<ErrorBox error={q.error} onRetry={q.reload} /></>);

  const a = q.data;
  const act = async (what, path, after) => {
    setBusyWhat(what);
    try {
      const audit = await run(() => hygieneApi.post(`score/audits/${enc(a.id)}/${path}`));
      if (after) after();
      else q.setData(audit);
    } catch {
      /* shown below */
    } finally {
      setBusyWhat("");
    }
  };
  const open = a.status === "in_progress";
  const editable = open;
  const s = a.score;
  const naPoints = a.questions.filter((x) => x.answer === "NA").reduce((sum, x) => sum + x.points, 0);
  const statusText = { in_progress: "In progress", completed: "Completed", discarded: "Discarded" }[a.status] || a.status;

  return (
    <div>
      {back}
      <section className="hy-card">
        <div className="hy-set-head-row">
          <h3 className="hy-set-h3">Self-audit {day(a.period_from)} – {day(a.period_to)}</h3>
          <span className="hy-badge">{statusText}</span>
        </div>
        <div className="hy-set-inline">
          <GradeBadge grade={s.grade} />
          <span className="hy-stat">{scoreOf(s.scaled, s.set_total)}</span>
          <span className="hy-muted hy-small">{s.label}</span>
        </div>
        <p className="hy-muted hy-small" style={{ margin: "8px 0 0" }}>
          {s.earned} of {s.applicable_max} points on the questions that apply
        </p>
        {s.unanswered.length > 0 ? (
          <div className="hy-note">
            Provisional score: {s.unanswered.length === 1 ? "1 question still needs your answer" : `${s.unanswered.length} questions still need your answer`}.
          </div>
        ) : null}
        {s.priority_failed.length > 0 ? <Alert>{priorityFailedText(s.priority_failed)}</Alert> : null}
        {s.not_applicable.length > 0 ? (
          <p className="hy-muted hy-small">
            {plural(s.not_applicable.length, "question", "questions")} not applicable ({naPoints} points left out). Grade
            bands on {s.applicable_max} points: {s.bands.map((b) => `${b.grade} from ${b.min_applicable}`).join(", ")}.
          </p>
        ) : null}
        {a.auto_filled_at ? <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>Filled from the records on {at(a.auto_filled_at)}</p> : null}
        {a.completed_at ? (
          <p className="hy-muted hy-small" style={{ margin: "4px 0 0" }}>Completed by {a.completed_by || "—"} on {at(a.completed_at)}</p>
        ) : null}

        {editable ? (
          <div style={{ marginTop: 12 }}>
            <div className="hy-set-inline">
              <button
                type="button"
                className="hy-btn hy-btn-primary"
                disabled={busy || s.unanswered.length > 0}
                onClick={() => act("complete", "complete")}
              >
                {busyWhat === "complete" ? "Finishing…" : "Finish and grade"}
              </button>
              <button type="button" className="hy-btn" disabled={busy} onClick={() => act("refresh", "refresh")}>
                {busyWhat === "refresh" ? "Reading your records…" : "Fill again from the records"}
              </button>
            </div>
            <p className="hy-muted hy-small" style={{ margin: "6px 0 0" }}>
              {s.unanswered.length === 0
                ? "All questions are answered."
                : s.unanswered.length === 1
                  ? "Answer 1 more question first."
                  : `Answer ${s.unanswered.length} more questions first.`}{" "}
              Your own answers stay.
            </p>
            {confirmDiscard ? (
              <div className="hy-note" style={{ marginTop: 10 }}>
                <p style={{ margin: "0 0 8px" }}>Discard this self-audit? It is kept in the records but never scored.</p>
                <div className="hy-set-inline">
                  <button type="button" className="hy-btn hy-set-danger" disabled={busy} onClick={() => act("discard", "discard", onBack)}>
                    Discard this self-audit
                  </button>
                  <button type="button" className="hy-btn" onClick={() => setConfirmDiscard(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" className="hy-link hy-small" style={{ marginTop: 10 }} onClick={() => setConfirmDiscard(true)}>
                Discard this self-audit
              </button>
            )}
          </div>
        ) : null}
        {a.status === "completed" ? (
          <div style={{ marginTop: 12 }}>
            <button type="button" className="hy-btn" disabled={busy} onClick={() => act("recompute", "recompute")}>
              {busyWhat === "recompute" ? "Recomputing…" : "Recompute with the current settings"}
            </button>
            <p className="hy-muted hy-small" style={{ margin: "6px 0 0" }}>A new score is added; the earlier ones are kept.</p>
          </div>
        ) : null}
        {error ? <Alert>{errorText(error)}</Alert> : null}
        {a.snapshots.length > 0 ? (
          <div>
            <h4 className="hy-set-h4">Scores of this self-audit</h4>
            <ul className="hy-muted hy-small" style={{ paddingLeft: 18, margin: 0 }}>
              {a.snapshots.map((sn) => (
                <li key={sn.id}>
                  {sn.kind === "completed" ? "Completed" : "Recomputed"} {at(sn.created_at)}:{" "}
                  {sn.grade ? `Grade ${sn.grade}` : "Non-compliance"} · {scoreOf(sn.scaled, sn.set_total)}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {a.risks.length > 0 ? (
        <section className="hy-card">
          <h3 className="hy-set-h3">Fix these first</h3>
          <RiskList risks={a.risks.slice(0, 5)} fix={fix} />
        </section>
      ) : null}

      {open ? (
        <Toggle id="audit-only-open" checked={onlyOpen} onChange={setOnlyOpen} label="Show only the questions that need your answer" />
      ) : null}
      {open && onlyOpen && !a.questions.some((x) => x.answer === null) ? (
        <Success>Every question has an answer: nothing is waiting for you.</Success>
      ) : null}

      {a.set.groups.map((g, gi) => {
        const questions = a.questions.filter((x) => x.group === g.key && (!onlyOpen || x.answer === null));
        if (questions.length === 0) return null;
        const gs = s.groups.find((x) => x.key === g.key);
        return (
          <section key={g.key} className="hy-card">
            <div className="hy-set-head-row">
              <h3 className="hy-set-h3">{gi + 1}. {g.name}</h3>
              {gs ? <span className="hy-muted hy-small">{gs.earned} of {gs.applicable}</span> : null}
            </div>
            <ol className="hy-list">
              {questions.map((x) => (
                <QuestionCard key={x.number} auditId={a.id} q={x} editable={editable} onSaved={(audit) => q.setData(audit)} />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

function SettingsForm({ onSaved }) {
  const q = useLoad(() => hygieneApi.get("score/settings"), []);
  const [run, busy, error] = useAction();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);
  if (!q.data) return null;
  const current = form || {
    set_key: q.data.settings.set_key,
    factor: String(q.data.settings.partial_factor),
    q32: String(q.data.settings.q32_points),
    strict: q.data.settings.priority_partial_fails,
  };
  const submit = async (e) => {
    e.preventDefault();
    setSaved(false);
    try {
      const data = await run(() =>
        hygieneApi.put("score/settings", {
          set_key: current.set_key,
          partial_factor: Number(current.factor),
          q32_points: Number(current.q32),
          priority_partial_fails: current.strict,
        })
      );
      q.setData(data);
      setSaved(true);
      onSaved();
    } catch {
      /* shown below */
    }
  };
  return (
    <details className="hy-card hy-set-audit-details">
      <summary>Score settings</summary>
      <form onSubmit={submit} noValidate style={{ marginTop: 10 }}>
        <p className="hy-muted hy-small">
          The FSSAI guidance does not say how Partial compliance is scored or what Q32 (packaging) is worth. These
          defaults are waiting for FDA Maharashtra to confirm them.
        </p>
        <Field label="Checklist" htmlFor="score-set">
          <select id="score-set" className="hy-select" value={current.set_key} onChange={(e) => setForm({ ...current, set_key: e.target.value })}>
            {q.data.sets.map((s) => (
              <option key={s.key} value={s.key}>{s.name} ({s.total_points} points)</option>
            ))}
          </select>
        </Field>
        <div className="hy-set-form2">
          <Field label="Points for partial compliance" htmlFor="score-partial">
            <select id="score-partial" className="hy-select" value={current.factor} onChange={(e) => setForm({ ...current, factor: e.target.value })}>
              {PARTIAL_FACTORS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Points of Q32 (packaging)" hint="Default 2." htmlFor="score-q32">
            <select id="score-q32" className="hy-select" value={current.q32} onChange={(e) => setForm({ ...current, q32: e.target.value })}>
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
        </div>
        <Toggle
          id="score-strict"
          checked={current.strict}
          onChange={(v) => setForm({ ...current, strict: v })}
          label="Partial compliance on a priority question also means Non-compliance"
        />
        {error ? <Alert>{errorText(error)}</Alert> : null}
        {saved && !busy ? <Success>Saved. Recompute a completed self-audit to see its score with these settings.</Success> : null}
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save the settings"}
        </button>
      </form>
    </details>
  );
}

function Overview({ data, onOpen, fix, onSettingsSaved }) {
  return (
    <div>
      {data.latest ? (
        <LiveCard live={data.latest} fix={fix} />
      ) : (
        <p className="hy-muted">No self-audit completed yet for this venue.</p>
      )}
      {data.in_progress ? (
        <section className="hy-card">
          <h3 className="hy-set-h3">Self-audit in progress</h3>
          <p className="hy-muted hy-small">
            Self-audit {day(data.in_progress.period_from)} – {day(data.in_progress.period_to)} ·{" "}
            {data.in_progress.answered} of {data.in_progress.total} questions answered
          </p>
          <button type="button" className="hy-btn hy-btn-primary" onClick={() => onOpen(data.in_progress.id)}>Continue</button>
        </section>
      ) : (
        <StartForm propertyId={data.property.id} onStarted={onOpen} />
      )}
      <section className="hy-card">
        <h3 className="hy-set-h3">Earlier self-audits</h3>
        {data.history.length === 0 ? (
          <p className="hy-muted hy-small" style={{ margin: 0 }}>No earlier self-audits.</p>
        ) : (
          <ul className="hy-list">
            {data.history.map((h) => (
              <li key={h.audit_id} className="hy-set-item">
                <div className="hy-set-item-main hy-set-inline">
                  <strong>{day(h.period_from)} – {day(h.period_to)}</strong>
                  {h.snapshot ? (
                    <>
                      <GradeBadge grade={h.snapshot.grade} />
                      <span className="hy-muted hy-small">{scoreOf(h.snapshot.scaled, h.snapshot.set_total)}</span>
                    </>
                  ) : null}
                </div>
                <button type="button" className="hy-btn hy-btn-sm" onClick={() => onOpen(h.audit_id)}>Open</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <SettingsForm onSaved={onSettingsSaved} />
    </div>
  );
}

function PropertyScorePanel({ propertyId, fix }) {
  const q = useLoad(() => hygieneApi.get(`score/properties/${enc(propertyId)}`), [propertyId]);
  const [openId, setOpenId] = useState(null);
  if (openId) {
    return (
      <AuditView
        id={openId}
        fix={fix}
        onBack={() => {
          setOpenId(null);
          q.reload(true);
        }}
      />
    );
  }
  return (
    <Loaded q={q}>
      {(data) =>
        !data.food_business ? (
          <div className="hy-note">The FSSAI self-audit is for businesses that serve food.</div>
        ) : (
          <Overview data={data} onOpen={setOpenId} fix={fix} onSettingsSaved={() => q.reload(true)} />
        )
      }
    </Loaded>
  );
}

export default function SelfAudit({ go, params, open, back }) {
  const props = useProperties();
  const [chosen, setChosen] = useState(null);
  const fix = useFix(go, open);
  const head = <PageHead title="FSSAI self-audit" onBack={back} backLabel="Settings" />;
  if (props.loading && !props.data) return (<>{head}<Loading /></>);
  if (props.error && !props.data) return (<>{head}<ErrorBox error={props.error} onRetry={props.reload} /></>);
  const list = props.data || [];
  const initial = params.get("property");
  const preferred = initial && list.some((p) => p.id === initial) ? initial : null;
  const propertyId = chosen || preferred || list[0]?.id || null;
  return (
    <>
      {head}
      <p className="hy-muted hy-small" style={{ marginTop: -4 }}>
        Know your FSSAI grade before the officer comes. Each question of the inspection checklist is answered from your
        documents, registers and checklists; you answer the rest, and you can change any answer with a note.
      </p>
      {list.length > 1 ? (
        <div style={{ maxWidth: 420 }}>
          <PropertySelect id="score-property" value={propertyId} onChange={setChosen} />
        </div>
      ) : null}
      {propertyId === null ? (
        <p className="hy-muted">Add a venue first.</p>
      ) : (
        <PropertyScorePanel key={propertyId} propertyId={propertyId} fix={fix} />
      )}
    </>
  );
}

