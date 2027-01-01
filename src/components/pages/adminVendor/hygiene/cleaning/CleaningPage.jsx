// Venue cleaning (Cleanliness Track): every area starts clean, and whoever used it proves with photos that it is clean
// again. Caterers and decorators after an event, housekeeping every day. A person checks the photos; nothing is fined
// without the owner's Approve. Data: HygieneTrack /cleaning/* through the bridge.
// Tabs are in the URL (?section=cleaning&tab=areas).
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Empty, Field, Loaded, useLoad, useProperties } from "../settings/common";
import Board from "./Board";
import EventsTab from "./EventsTab";
import AreasTab from "./AreasTab";
import CompaniesTab from "./CompaniesTab";
import RoutinesTab from "./RoutinesTab";
import FinesTab from "./FinesTab";
import RulesTab from "./RulesTab";
import { setupSteps } from "./cleaningUtil";
import "../settings/settings.css";
import "./cleaning.css";

const TABS = [
  { id: "today", label: "Today", Tab: Board },
  { id: "events", label: "Events", Tab: EventsTab },
  { id: "areas", label: "Areas", Tab: AreasTab },
  { id: "companies", label: "Caterers & decorators", Tab: CompaniesTab },
  { id: "daily", label: "Daily cleaning", Tab: RoutinesTab },
  { id: "fines", label: "Fines", Tab: FinesTab },
  { id: "rules", label: "Rules", Tab: RulesTab },
];

function SetupList({ overview, open }) {
  const steps = setupSteps(overview);
  const left = steps.filter((s) => !s.done).length;
  if (!left) return null;
  return (
    <section className="hy-card" aria-label="Get started">
      <h2 className="hy-set-h3">Get started: {left} {left === 1 ? "step" : "steps"} left</h2>
      <ol className="hy-clean-steps">
        {steps.map((s, i) => (
          <li key={s.id}>
            <span className={`hy-set-step hy-set-step-sm ${s.done ? "is-done" : ""}`} aria-hidden="true">{s.done ? "✓" : i + 1}</span>
            <span className={s.done ? "hy-muted" : ""}>{s.label}</span>
            {s.done ? null : (
              <button type="button" className="hy-btn hy-btn-sm" onClick={() => open(s.tab)}>Open</button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Venue({ propertyId, go, params }) {
  const q = useLoad(() => hygieneApi.get(`cleaning/properties/${encodeURIComponent(propertyId)}`), [propertyId]);
  const tab = TABS.find((t) => t.id === params?.get("tab")) || TABS[0];
  const open = (id) => (id === "whatsapp" ? go("settings", { page: "whatsapp" }) : go("cleaning", id === "today" ? {} : { tab: id }));
  return (
    <Loaded q={q}>
      {(overview) => (
        <>
          <div className="hy-set-tabs" role="tablist" aria-label="Venue cleaning">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t === tab}
                className={`hy-set-tab ${t === tab ? "is-active" : ""}`}
                onClick={() => open(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab.id === "today" ? <SetupList overview={overview} open={open} /> : null}
          <tab.Tab overview={overview} setOverview={q.setData} reload={() => q.reload(true)} open={open} go={go} />
        </>
      )}
    </Loaded>
  );
}

export default function CleaningPage({ go, params }) {
  const properties = useProperties();
  const [chosen, setChosen] = useState(null);
  return (
    <Loaded q={properties}>
      {(list) => {
        const active = (list || []).filter((p) => p.status !== "inactive");
        if (!active.length) return <Empty title="Add your venue first">Open Venues &amp; areas to add it.</Empty>;
        const id = chosen || active[0].id;
        return (
          <>
            {active.length > 1 ? (
              <Field label="Venue" htmlFor="hy-clean-venue">
                <select id="hy-clean-venue" className="hy-select" value={id} onChange={(e) => setChosen(e.target.value)}>
                  {active.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
            ) : null}
            <Venue key={id} propertyId={id} go={go} params={params} />
          </>
        );
      }}
    </Loaded>
  );
}
