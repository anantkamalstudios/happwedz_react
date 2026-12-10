// HygieneTrack for venues, run entirely inside HappyWedz. The vendor never
// visits hygienetrack.in: every screen here calls HygieneTrack through the
// HappyWedz bridge (hygieneApi.js).
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import hygieneApi, { hygieneError } from "./hygieneApi";
import SetupWizard from "./setup/SetupWizard";
import TodayPage from "./today/TodayPage";
import ChecklistsPage from "./checklists/ChecklistsPage";
import ReviewPage from "./checklists/ReviewPage";
import ExceptionsPage from "./checklists/ExceptionsPage";
import ActionsPage from "./checklists/ActionsPage";
import SopsPage from "./sops/SopsPage";
import SchedulesPage from "./sops/SchedulesPage";
import PeoplePage from "./people/PeoplePage";
import ReportsPage from "./reports/ReportsPage";
import PropertiesPage from "./reports/PropertiesPage";
import SettingsPage from "./settings/SettingsPage";
import "./hygiene.css";

export const SECTIONS = [
  { id: "today", label: "Today", Component: TodayPage },
  { id: "checklists", label: "Checklists", Component: ChecklistsPage },
  { id: "review", label: "Review", Component: ReviewPage },
  { id: "exceptions", label: "Problems", Component: ExceptionsPage },
  { id: "actions", label: "Actions", Component: ActionsPage },
  { id: "sops", label: "SOPs", Component: SopsPage },
  { id: "schedules", label: "Schedules", Component: SchedulesPage },
  { id: "people", label: "Staff", Component: PeoplePage },
  { id: "properties", label: "Venues & areas", Component: PropertiesPage },
  { id: "reports", label: "Reports", Component: ReportsPage },
  { id: "settings", label: "Settings", Component: SettingsPage },
];

export default function HygienePage() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [activating, setActivating] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setStatus(await hygieneApi.status());
    } catch (err) {
      setError(hygieneError(err, "Could not load Hygiene."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activate = async () => {
    setActivating(true);
    setError("");
    try {
      await hygieneApi.activate();
      await load();
    } catch (err) {
      setError(hygieneError(err, "Could not switch on Hygiene."));
    } finally {
      setActivating(false);
    }
  };

  const section = SECTIONS.find((s) => s.id === params.get("section")) || SECTIONS[0];
  const go = (id, extra = {}) => setParams({ section: id, ...extra });

  let body;
  if (error && !status) {
    body = (
      <div className="hy-card hy-center">
        <p>{error}</p>
        <button type="button" className="hy-btn" onClick={load}>Try again</button>
      </div>
    );
  } else if (!status) {
    body = <div className="hy-card hy-center hy-muted">Loading…</div>;
  } else if (!status.configured) {
    body = <div className="hy-card hy-center">Hygiene is being set up by HappyWedz. Please check back soon.</div>;
  } else if (!status.eligible) {
    body = <div className="hy-card hy-center">Hygiene checklists are available for venues only.</div>;
  } else if (!status.account) {
    body = (
      <div className="hy-card hy-hero">
        <h2>Hygiene & daily checklists for your venue</h2>
        <p className="hy-muted">
          Your staff get their checklists on WhatsApp — kitchen, banquet hall, washrooms, safety —
          with photos and temperatures. You see who did what, and every problem, right here.
        </p>
        {status.accountRow?.lastError ? (
          <div className="hy-alert">{status.accountRow.lastError === "email_taken"
            ? "Your email already has a HygieneTrack account. Contact HappyWedz support to link it."
            : `Last attempt failed: ${status.accountRow.lastError}`}</div>
        ) : null}
        {error ? <div className="hy-alert">{error}</div> : null}
        <button type="button" className="hy-btn hy-btn-primary" onClick={activate} disabled={activating}>
          {activating ? "Switching on…" : "Switch on Hygiene"}
        </button>
      </div>
    );
  } else if (status.account.status === "suspended") {
    body = (
      <div className="hy-card hy-center">
        Hygiene is paused because your plan no longer includes it. Renew or upgrade your plan to continue.
      </div>
    );
  } else if (status.hygieneTrack && !status.hygieneTrack.onboardingCompleted) {
    body = <SetupWizard onDone={load} />;
  } else {
    const { Component } = section;
    body = (
      <>
        <nav className="hy-subnav" aria-label="Hygiene sections">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`hy-subnav-btn ${s.id === section.id ? "is-active" : ""}`}
              onClick={() => go(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>
        <Component go={go} params={params} status={status} />
      </>
    );
  }

  return (
    <div className="hy-page">
      <header className="hy-head">
        <h1 className="hy-title">Hygiene</h1>
      </header>
      {body}
    </div>
  );
}
