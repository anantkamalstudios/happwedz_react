// Hygiene set-up wizard: HygieneTrack's kitchen set-up for food businesses (opspilot-web
// src/features/onboarding/kitchen/wizard.tsx), run inside HappyWedz. A HappyWedz venue is a Banquet / Event Venue,
// so the steps are: 1 Your Business, 2 Size & Turnover, 3 FSSAI Licence, 4 Equipment, 5 Team, 6 Modules,
// 7 Connect WhatsApp (optional), 8 Go Live — then the live screen. Each step is saved as it is left.
// HygieneTrack's "Choose Plan" (Cashfree) is replaced by the HappyWedz plan: Go Live needs Hygiene access on.
// Props: { onDone } — called when the venue is live and opens the dashboard (the page reloads its status).
import React, { useCallback, useEffect, useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import { TypeStep, SizeStep, LicenceStep, EquipmentStep } from "./stepsBusiness";
import { TeamStep, ModulesStep, PlanStep, LiveScreen } from "./stepsTeam";
import WhatsappStep from "./WhatsappStep";
import { Toast } from "./setupUi";
import { LICENCE_TYPES, MODULES, STEPS, TOTAL, errText, stepsDone } from "./setupUtil";
import "./setup.css";

function Rail({ current, done, reachable, onOpen }) {
  const doneCount = STEPS.filter((s) => done[s.key]).length;
  return (
    <nav className="hy-card hy-setup-rail-card" aria-label="Setup steps">
      <h3>Setup steps</h3>
      <ol>
        {STEPS.map((s, i) => {
          const on = s.key === current;
          const ticked = done[s.key] && !on;
          return (
            <li key={s.key}>
              <button
                type="button"
                className={`hy-setup-rail-btn ${on ? "is-on" : ""} ${ticked ? "is-done" : ""}`}
                disabled={!reachable(s.key)}
                aria-current={on ? "step" : undefined}
                onClick={() => onOpen(s.key)}
              >
                <span className="hy-setup-dot" aria-hidden="true">
                  {ticked ? "✓" : i + 1}
                </span>
                {s.label}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="hy-setup-time">
        {done.plan
          ? "Set-up complete"
          : `About ${Math.max(1, TOTAL + 1 - doneCount)} ${Math.max(1, TOTAL + 1 - doneCount) === 1 ? "minute" : "minutes"} left`}
      </p>
    </nav>
  );
}

/** HygieneTrack's "Live Preview" card (kitchen/live-preview.tsx). */
function Preview({ data, kitchen }) {
  const fssai = kitchen?.property?.fssai;
  const verified = Boolean(fssai?.verified_at);
  const type = fssai?.licence_type || kitchen?.property?.licence_type || null;
  const stats = [
    { value: kitchen?.calendar?.totals?.tasks ?? 0, label: "Tasks In Calendar" },
    { value: kitchen?.staff?.length || kitchen?.profile?.staff_planned || 0, label: "Staff" },
    { value: MODULES.length - (kitchen?.modules?.off?.length || 0), label: "Modules" },
    { value: 47, label: "Check Points" },
  ];
  return (
    <aside className="hy-card hy-setup-preview" aria-label="Live Preview">
      <p className="hy-muted hy-small" style={{ margin: "0 0 8px", fontWeight: 700 }}>
        LIVE PREVIEW
      </p>
      <p className="hy-setup-preview-name">{data?.business?.name || "Your Business"}</p>
      <p className="hy-muted hy-small" style={{ margin: 0 }}>
        {["Banquet / Event Venue", kitchen?.property?.city].filter(Boolean).join(" · ")}
      </p>
      {kitchen && (
        <>
          <dl className="hy-setup-preview-stats">
            {stats.map((s) => (
              <div key={s.label}>
                <dd style={{ margin: 0 }}>
                  <b>{s.value}</b>
                </dd>
                <dt>
                  <span>{s.label}</span>
                </dt>
              </div>
            ))}
          </dl>
          <p className={`hy-small ${verified ? "hy-setup-ok" : "hy-note"}`} style={{ marginBottom: 0 }}>
            {verified
              ? `FSSAI Verified · ${type ? LICENCE_TYPES[type] : ""} · ${type === "registration" ? "Part I" : "Part II"}`
              : "FSSAI Licence Not Verified Yet"}
          </p>
        </>
      )}
    </aside>
  );
}

export default function SetupWizard({ onDone }) {
  const [data, setData] = useState(null); // GET /onboarding
  const [kitchen, setKitchen] = useState(null); // GET /onboarding/kitchen (once the outlet exists)
  const [access, setAccess] = useState({ active: false, until: null });
  const [waConnected, setWaConnected] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [current, setCurrent] = useState(null);
  const [result, setResult] = useState(null);
  const [toast, setToast] = useState("");
  const panel = useRef(null);
  const moved = useRef(false);
  const endToast = useCallback(() => setToast(""), []);

  const loadKitchen = useCallback(async () => {
    const k = await hygieneApi.get("onboarding/kitchen");
    setKitchen(k);
    return k;
  }, []);

  /** Both states again (after a change that touches the business, outlet or kitchen). */
  const reload = useCallback(async () => {
    const d = await hygieneApi.get("onboarding");
    setData(d);
    if (d?.properties?.length) await loadKitchen();
    return d;
  }, [loadKitchen]);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const [d, st] = await Promise.all([
        hygieneApi.get("onboarding"),
        hygieneApi.status().catch(() => null),
      ]);
      const acc = st?.hygieneTrack?.access || {};
      // HygieneTrack reports { state: "paid" | "open" | "trial" | "locked", paid_until }; older backends sent { active, until }.
      const on = acc.state ? acc.state === "paid" || acc.state === "open" : Boolean(acc.active);
      setAccess({ active: on, until: acc.until || acc.paid_until || st?.accessUntil || null });
      let k = null;
      if (d?.properties?.length) k = await hygieneApi.get("onboarding/kitchen");
      setData(d);
      setKitchen(k);
      hygieneApi
        .get("whatsapp")
        .then((c) => setWaConnected(Boolean(c?.connected)))
        .catch(() => {});
    } catch (err) {
      setLoadError(errText(err, "This page could not be loaded."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const done = stepsDone(kitchen, { planActive: access.active, whatsappConnected: waConnected });

  // The first step not saved yet (Go Live when everything is); Connect WhatsApp may be left for later.
  useEffect(() => {
    if (!data || current) return;
    if (!data.properties?.length || !kitchen) {
      setCurrent("type");
      return;
    }
    const open = STEPS.find((s) => s.key !== "whatsapp" && !done[s.key]);
    setCurrent(open ? open.key : "plan");
  }, [data, kitchen, current, done]);

  useEffect(() => {
    if (moved.current) panel.current?.focus();
  }, [current, result]);

  const go = (key) => {
    moved.current = true;
    setCurrent(key);
  };
  const at = Math.max(0, STEPS.findIndex((s) => s.key === current));
  const back = () => go(STEPS[Math.max(0, at - 1)].key);
  const forward = () => {
    const step = STEPS[at];
    setToast(`${step.label} saved`);
    go(STEPS[Math.min(STEPS.length - 1, at + 1)].key);
  };
  const reachable = (key) => {
    if (key === current) return true;
    if (!kitchen) return false;
    const idx = STEPS.findIndex((s) => s.key === key);
    return STEPS.slice(0, idx).every((s) => s.key === "whatsapp" || done[s.key]);
  };

  if (loadError && !data) {
    return (
      <div className="hy-card hy-center">
        <p>{loadError}</p>
        <button type="button" className="hy-btn" onClick={load}>
          Try Again
        </button>
      </div>
    );
  }
  if (!data || !current) {
    return <div className="hy-card hy-center hy-muted">Loading…</div>;
  }

  const common = { data, kitchen, setData, setKitchen, reload, onBack: back, onNext: forward };
  let body;
  if (result) {
    body = (
      <LiveScreen
        result={result}
        businessName={data.business?.name || kitchen?.property?.name || ""}
        onDashboard={() => onDone && onDone()}
      />
    );
  } else if (current === "type" || !kitchen) {
    body = (
      <TypeStep
        data={data}
        setData={setData}
        onSaved={async () => {
          await reload();
          forward();
        }}
      />
    );
  } else if (current === "size") {
    body = <SizeStep {...common} />;
  } else if (current === "licence") {
    body = <LicenceStep {...common} />;
  } else if (current === "equipment") {
    body = <EquipmentStep {...common} reload={loadKitchen} />;
  } else if (current === "staff") {
    body = <TeamStep {...common} />;
  } else if (current === "modules") {
    body = <ModulesStep {...common} />;
  } else if (current === "whatsapp") {
    body = (
      <WhatsappStep
        onBack={back}
        onNext={() => go("plan")}
        onConnection={(c) => setWaConnected(Boolean(c?.connected))}
        notify={setToast}
      />
    );
  } else {
    body = (
      <PlanStep
        planActive={access.active}
        planUntil={access.until}
        onBack={back}
        onLive={(r) => {
          setResult(r);
          if (r?.kitchen) setKitchen(r.kitchen);
          moved.current = true;
        }}
      />
    );
  }

  const shownAt = result ? TOTAL : at + 1;
  return (
    <>
      <div className="hy-setup-intro">
        <h2>Set Up Cleanliness Track</h2>
        <p className="hy-muted">A few short steps. Each step is saved as you go.</p>
      </div>
      <div className="hy-setup">
        <div className="hy-setup-rail">
          <Rail current={result ? null : current} done={done} reachable={reachable} onOpen={go} />
          <Preview data={data} kitchen={kitchen} />
        </div>
        <div style={{ minWidth: 0 }}>
          {!result && (
            <div className="hy-setup-phone">
              <div className="hy-setup-phone-row">
                <b>{STEPS[at].label}</b>
                <span className="hy-muted">
                  Step {shownAt} Of {TOTAL}
                </span>
              </div>
            </div>
          )}
          <div
            key={`${current}-${result ? "live" : ""}`}
            ref={panel}
            tabIndex={-1}
            className="hy-card hy-setup-panel"
            style={{ outline: "none" }}
          >
            <div className="hy-setup-bar" aria-hidden="true" style={{ marginBottom: 18 }}>
              <i style={{ width: `${(shownAt / TOTAL) * 100}%` }} />
            </div>
            {body}
          </div>
        </div>
      </div>
      <Toast message={toast} onDone={endToast} />
    </>
  );
}
