// HygieneTrack for venues, run entirely inside HappyWedz. The vendor never
// visits hygienetrack.in: every screen here calls HygieneTrack through the
// HappyWedz bridge (hygieneApi.js).
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import hygieneApi, { hygieneError } from "./hygieneApi";
import SetupWizard from "./setup/SetupWizard";
import VenueStart from "./setup/VenueStart";
import CleaningPage from "./cleaning/CleaningPage";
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
  { id: "cleaning", label: "Venue cleaning", Component: CleaningPage },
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

/** A wedding venue that did not set up kitchen checklists sees only what it needs. */
const VENUE_SECTIONS = ["cleaning", "people", "settings"].map((id) => SECTIONS.find((s) => s.id === id));

/** How far a venue that has not finished the kitchen set-up is: "start" (nothing yet), "wizard" or "venue". */
async function venueStage() {
  const onboarding = await hygieneApi.get("onboarding");
  const property = onboarding?.properties?.[0];
  if (!property) return { stage: "start", onboarding };
  const overview = await hygieneApi.get(`cleaning/properties/${encodeURIComponent(property.id)}`);
  return { stage: overview?.settings ? "venue" : "wizard", onboarding };
}

export default function HygienePage() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [activating, setActivating] = useState(false);
  const [venue, setVenue] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const next = await hygieneApi.status();
      const unfinished = next.account && next.account.status !== "suspended" && next.hygieneTrack && !next.hygieneTrack.onboardingCompleted;
      // The wizard shows its own message when HygieneTrack cannot answer.
      setVenue(unfinished ? await venueStage().catch(() => ({ stage: "wizard" })) : null);
      setStatus(next);
    } catch (err) {
      setError(hygieneError(err, "Could not load Cleanliness Track."));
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
      setError(hygieneError(err, "Could not switch on Cleanliness Track."));
    } finally {
      setActivating(false);
    }
  };

  const sections = venue?.stage === "venue" ? VENUE_SECTIONS : SECTIONS;
  const section = sections.find((s) => s.id === params.get("section")) || sections[0];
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
    body = <div className="hy-card hy-center">Cleanliness Track is being set up by HappyWedz. Please check back soon.</div>;
  } else if (!status.eligible) {
    body = <div className="hy-card hy-center">Cleanliness Track checklists are available for venues only.</div>;
  } else if (!status.account) {
    body = (
      <div className="hy-card hy-hero">
        <h2>Cleanliness Track for your venue</h2>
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
          {activating ? "Switching on…" : "Switch on Cleanliness Track"}
        </button>
      </div>
    );
  } else if (status.account.status === "suspended") {
    body = (
      <div className="hy-card hy-center">
        Cleanliness Track is paused because your plan no longer includes it. Renew or upgrade your plan to continue.
      </div>
    );
  } else if (venue?.stage === "start") {
    body = <VenueStart onboarding={venue.onboarding} onVenue={load} onKitchen={() => setVenue({ ...venue, stage: "wizard" })} />;
  } else if (venue?.stage === "wizard" || (venue && params.get("section") === "kitchen-setup")) {
    body = (
      <>
        {venue.stage === "venue" ? (
          <button type="button" className="hy-link" onClick={() => go("cleaning")}>‹ Back to venue cleaning</button>
        ) : null}
        <SetupWizard onDone={load} />
      </>
    );
  } else {
    const { Component } = section;
    body = (
      <>
        <nav className="hy-subnav" aria-label="Cleanliness Track sections">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`hy-subnav-btn ${s.id === section.id ? "is-active" : ""}`}
              onClick={() => go(s.id)}
            >
              {s.label}
            </button>
          ))}
          {venue ? (
            <button type="button" className="hy-subnav-btn" onClick={() => go("kitchen-setup")}>+ Kitchen checklists</button>
          ) : null}
        </nav>
        <Component go={go} params={params} status={status} />
      </>
    );
  }

  return (
    <div className="hy-page">
      {body}
    </div>
  );
}
