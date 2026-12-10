// Steps 5, 6 and 8 of the set-up and the live screen: Team, Modules, Go Live
// (HygieneTrack kitchen/team-proto, modules-step, plan-step, live-step).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Foot, Heading } from "./setupUi";
import { FREQUENCIES, LANGUAGES, MODULES, PLAN_OFF_TEXT, ROLES, errText, isPlanOff, taskText } from "./setupUtil";

/* ---------- Step 5: Team ---------- */

const AVATAR = ["#ed1173", "#f59e0b", "#16804a", "#0284c7", "#9d174d", "#1f2330"];

export function TeamStep({ kitchen, setKitchen, onBack, onNext }) {
  const [drafts, setDrafts] = useState(() =>
    kitchen.staff?.length ? [] : [{ key: 1, full_name: "", role: "cook", language: "mr", whatsapp_number: "" }]
  );
  const [seq, setSeq] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const staff = kitchen.staff || [];
  const firstShift = kitchen.property?.shifts?.[0]?.id ?? null;
  const shifts = Math.max(1, kitchen.property?.shifts?.length ?? 1);
  const supervisors =
    staff.filter((m) => m.role === "supervisor" || m.role === "manager").length +
    drafts.filter((d) => d.full_name.trim() && (d.role === "supervisor" || d.role === "manager")).length;

  const change = async (request) => {
    setError("");
    try {
      setKitchen(await request());
    } catch (err) {
      setError(errText(err));
    }
  };
  const update = (id, patch) =>
    change(() => hygieneApi.patch(`onboarding/kitchen/staff/${encodeURIComponent(id)}`, patch));
  const remove = (id) => change(() => hygieneApi.del(`onboarding/kitchen/staff/${encodeURIComponent(id)}`));

  const next = async () => {
    setBusy(true);
    setError("");
    try {
      let left = drafts;
      for (const d of drafts) {
        if (!d.full_name.trim()) continue;
        const number = d.whatsapp_number.trim();
        setKitchen(
          await hygieneApi.post("onboarding/kitchen/staff", {
            full_name: d.full_name.trim(),
            role: d.role,
            language: d.language,
            channel: number ? "whatsapp" : "tablet",
            whatsapp_number: number || null,
            shift_id: firstShift,
          })
        );
        left = left.filter((x) => x.key !== d.key);
        setDrafts(left);
      }
      setDrafts([]);
      setKitchen(await hygieneApi.put("onboarding/kitchen/steps/staff", {}));
      onNext();
    } catch (err) {
      const fields = err?.response?.data?.error?.details?.fields || [];
      setError(fields.length ? fields.map((f) => f.message).join(" ") : errText(err));
    } finally {
      setBusy(false);
    }
  };

  const roleSelect = (value, onChange, label) => (
    <select aria-label={label} className="hy-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {ROLES.map(([k, l]) => (
        <option key={k} value={k}>
          {l}
        </option>
      ))}
    </select>
  );
  const langSelect = (value, onChange, label) => (
    <select aria-label={label} className="hy-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {LANGUAGES.map(([k, l]) => (
        <option key={k} value={k}>
          {l}
        </option>
      ))}
    </select>
  );
  const avatar = (name, i) => (
    <span className="hy-setup-avatar" aria-hidden="true" style={{ background: AVATAR[i % AVATAR.length] }}>
      {(name.trim()[0] || "?").toUpperCase()}
    </span>
  );

  return (
    <section aria-labelledby="hy-setup-team">
      <Heading id="hy-setup-team" step={5} title="Add Your Team" intro="Each person gets tasks in their own language." />
      <ul className="hy-setup-people">
        {staff.map((m, i) => (
          <li key={m.id} className="hy-setup-person">
            {avatar(m.full_name, i)}
            <input
              aria-label={`Name of person ${i + 1}`}
              className="hy-input"
              defaultValue={m.full_name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== m.full_name) update(m.id, { full_name: v });
              }}
            />
            <div className="hy-setup-person-more">
              {roleSelect(m.role || "cook", (r) => update(m.id, { role: r }), `Role of person ${i + 1}`)}
              {langSelect(m.language, (l) => update(m.id, { language: l }), `Language of person ${i + 1}`)}
              <span className="hy-setup-muted-cell hy-setup-wide">{m.whatsapp_number || "Kitchen tablet"}</span>
            </div>
            <button
              type="button"
              className="hy-setup-x"
              aria-label={`Remove ${m.full_name}`}
              onClick={() => remove(m.id)}
              style={{ gridColumn: 3, gridRow: 1 }}
            >
              ×
            </button>
          </li>
        ))}
        {drafts.map((d, j) => {
          const i = staff.length + j;
          const set = (patch) => setDrafts((list) => list.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
          return (
            <li key={d.key} className="hy-setup-person">
              {avatar(d.full_name, i)}
              <input
                aria-label={`Name of person ${i + 1}`}
                placeholder="Name"
                className="hy-input"
                value={d.full_name}
                onChange={(e) => set({ full_name: e.target.value })}
              />
              <div className="hy-setup-person-more">
                {roleSelect(d.role, (r) => set({ role: r }), `Role of person ${i + 1}`)}
                {langSelect(d.language, (l) => set({ language: l }), `Language of person ${i + 1}`)}
                <input
                  aria-label={`WhatsApp number of person ${i + 1}`}
                  placeholder="WhatsApp number"
                  inputMode="tel"
                  className="hy-input hy-setup-wide"
                  value={d.whatsapp_number}
                  onChange={(e) => set({ whatsapp_number: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="hy-setup-x"
                aria-label={`Remove ${d.full_name || "Name"}`}
                onClick={() => setDrafts((list) => list.filter((x) => x.key !== d.key))}
                style={{ gridColumn: 3, gridRow: 1 }}
              >
                ×
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        className="hy-setup-add"
        onClick={() => {
          setDrafts((list) => [...list, { key: seq, full_name: "", role: "cook", language: "hi", whatsapp_number: "" }]);
          setSeq((n) => n + 1);
        }}
      >
        + Add Team Member
      </button>
      <p className="hy-muted hy-small" style={{ marginTop: 6 }}>
        With a WhatsApp number they get tasks on WhatsApp; without one, on the kitchen tablet.
      </p>
      {supervisors >= shifts ? (
        <p className="hy-setup-ok">
          ✓ A supervisor is assigned for each of your {shifts} shifts. Upload their FoSTaC certificates later.
        </p>
      ) : (
        <div className="hy-note">
          ⚠ You need a FoSTaC-trained Food Safety Supervisor for every shift ({supervisors} of {shifts} covered).
        </div>
      )}
      <Alert>{error}</Alert>
      <Foot onBack={onBack} onNext={next} busy={busy} />
    </section>
  );
}

/* ---------- Step 6: Modules ---------- */

const PLANS = [
  ["lite", "Thela Lite"],
  ["recommended", "Recommended"],
  ["all", "All 12"],
];

export function ModulesStep({ kitchen, setKitchen, onBack, onNext }) {
  const mods = kitchen.modules || { off: [], core: [], optional: [], features: [] };
  const { core = [], optional = [], features = [] } = mods;
  const [off, setOff] = useState(mods.off || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const planOff = (plan) =>
    plan === "lite"
      ? [...optional]
      : plan === "all"
      ? []
      : optional.filter((m) => m === "training" || (m === "receiving" && kitchen.kind === "thela"));
  const plan =
    PLANS.map(([p]) => p).find((p) => {
      const want = planOff(p);
      return want.length === off.length && want.every((m) => off.includes(m));
    }) || null;

  const next = async () => {
    setBusy(true);
    setError("");
    try {
      setKitchen(await hygieneApi.put("onboarding/kitchen/modules", { off }));
      onNext();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="hy-setup-modules">
      <Heading
        id="hy-setup-modules"
        step={6}
        title="Your Modules"
        intro="Recommended for your licence. Core modules always stay on."
      />
      <div className="hy-setup-tabs" role="group" aria-label="Quick Choice">
        {PLANS.map(([p, label]) => (
          <button
            key={p}
            type="button"
            aria-pressed={plan === p}
            className={`hy-setup-tab ${plan === p ? "is-on" : ""}`}
            onClick={() => setOff(planOff(p))}
          >
            {label}
          </button>
        ))}
      </div>
      <ul className="hy-setup-modules">
        {MODULES.map(([m, name]) => {
          const isCore = core.includes(m);
          const switchable = optional.includes(m);
          const active = !off.includes(m);
          const body = (
            <>
              {isCore && <span className="hy-setup-core">Core</span>}
              <span className="hy-setup-check" aria-hidden="true">
                {active ? "✓" : ""}
              </span>
              <span>{name}</span>
            </>
          );
          return (
            <li key={m}>
              {switchable ? (
                <label className={`hy-setup-module is-switch ${active ? "is-on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) =>
                      setOff((list) => (e.target.checked ? list.filter((x) => x !== m) : [...list, m]))
                    }
                  />
                  {body}
                </label>
              ) : (
                <div
                  className={`hy-setup-module ${active ? "is-on" : ""}`}
                  title={
                    isCore
                      ? "Core modules are what FSSAI inspectors check, so they always stay on."
                      : features.includes(m)
                      ? "Always included in HygieneTrack."
                      : undefined
                  }
                >
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="hy-muted hy-small" style={{ marginTop: 10 }}>
        Core modules are what FSSAI inspectors check, so they always stay on.
      </p>
      <Alert>{error}</Alert>
      <Foot onBack={onBack} onNext={next} busy={busy} />
    </section>
  );
}

/* ---------- Step 8: Go Live (HygieneTrack's "Choose Plan": the plan is HappyWedz's) ---------- */

export function PlanStep({ planActive, planUntil, onBack, onLive }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const live = async () => {
    setBusy(true);
    setError(null);
    try {
      onLive(await hygieneApi.post("onboarding/kitchen/go-live", {}));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const until = planUntil
    ? new Date(planUntil).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;

  return (
    <section aria-labelledby="hy-setup-plan">
      <Heading
        id="hy-setup-plan"
        step={8}
        title="Go Live"
        intro="Going live sets up your checklists and schedules. Your team gets its first tasks at the start of tomorrow's first shift."
      />
      {planActive ? (
        <p className="hy-setup-ok">
          ✓ Your plan is active{until ? ` until ${until}` : ""}. Go live to start your team's daily tasks.
        </p>
      ) : (
        <div className="hy-note">{PLAN_OFF_TEXT}</div>
      )}
      {error && !(isPlanOff(error) && !planActive) && <Alert>{errText(error)}</Alert>}
      <Foot onBack={onBack} onNext={live} nextLabel="Go Live" finish busy={busy} disabled={!planActive} />
    </section>
  );
}

/* ---------- The live screen ---------- */

const DAILY = ["every_shift", "three_times_daily", "daily"];

export function LiveScreen({ result, businessName, onDashboard }) {
  const kitchen = result.kitchen || {};
  const plan = (kitchen.calendar?.groups || [])
    .filter((g) => DAILY.includes(g.frequency))
    .flatMap((g) => g.tasks.map((task) => ({ task, frequency: g.frequency })))
    .slice(0, 6);
  const checklists = (result.sops_created || 0) + (result.sops_kept || 0);
  const schedules = (result.schedules_created || 0) + (result.schedules_kept || 0);

  return (
    <section aria-labelledby="hy-setup-live" className="hy-setup-live">
      <p className="hy-setup-kicker">All Set</p>
      <h2 id="hy-setup-live" className="hy-setup-title">
        {businessName || "Your Business"} Is Live!
      </h2>
      <p className="hy-muted">Your team gets its first tasks at the start of tomorrow's first shift.</p>
      <div className="hy-setup-live-grid">
        <div style={{ textAlign: "center" }}>
          <div className="hy-setup-ring">
            <div>
              <b>{checklists}</b>
              <span>checklists</span>
            </div>
          </div>
          <small className="hy-muted" style={{ display: "block", marginTop: 8, fontWeight: 700 }}>
            {schedules} {schedules === 1 ? "schedule" : "schedules"} set up
          </small>
        </div>
        <div>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 10px" }}>Tomorrow's Plan</h3>
          {plan.length ? (
            <ul className="hy-setup-plan">
              {plan.map(({ task, frequency }, i) => (
                <li key={`${task.key}-${i}`}>
                  <span>{FREQUENCIES[frequency] || frequency}</span>
                  <span>{taskText(task)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hy-muted">No daily tasks in your calendar yet.</p>
          )}
        </div>
      </div>
      {result.sops_created === 0 && result.schedules_created === 0 && checklists > 0 && (
        <p className="hy-muted hy-small">Already live: nothing new was needed.</p>
      )}
      <button type="button" className="hy-btn hy-btn-primary" onClick={onDashboard}>
        Open Dashboard →
      </button>
    </section>
  );
}
