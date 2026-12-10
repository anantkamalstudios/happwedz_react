// Settings → Troubleshooting: HygieneTrack's common problems (Problem →
// possible causes → how to fix it), with the steps rewritten for the screens
// here in HappyWedz. Searchable. Sign-in and password problems are left out:
// the vendor never signs in to HygieneTrack.
import React, { useState } from "react";
import { PageHead } from "./common";

// Each step may name a place: [text, sectionId, params].
const ITEMS = [
  {
    id: "not-received",
    problem: "A staff member did not get their checklist on WhatsApp",
    causes: [
      "WhatsApp is not connected or the templates are not approved yet.",
      "The person is not active (not invited, invited, declined, unreachable or opted out).",
      "The SOP is not published, the schedule is paused, or it is assigned to a shift nobody is on.",
      "The person is on leave that day.",
    ],
    steps: [
      ["Open the checklist in Checklists: a Not delivered checklist says why.", "checklists"],
      ["In Staff, check the person's WhatsApp status and send the welcome message again.", "people"],
      ["In Settings → WhatsApp, check that all three steps are done.", "settings", { page: "whatsapp" }],
      ["In Schedules, read the warnings on the schedule.", "schedules"],
      ["Managers can still send it with Start a log (for logs) or reassign the steps inside the checklist.", "checklists"],
    ],
  },
  {
    id: "not-submitting",
    problem: "A checklist will not submit",
    causes: [
      "A mandatory item is not answered (mandatory items cannot be skipped).",
      "A failed or out-of-range answer needs a reason or a photo.",
      "The WhatsApp conversation window closed.",
      "The checklist is open on the other channel (WhatsApp or tablet).",
    ],
    steps: [
      ["Answer every mandatory item; send back to change the last answer."],
      ["Send the reason or photo that is asked for."],
      ["Press Continue on the reminder message to carry on."],
      ["Finish the checklist where it was started: a checklist open on WhatsApp must be finished there."],
    ],
  },
  {
    id: "photo",
    problem: "A photo or file will not upload",
    causes: [
      "The file is too large (photos and documents: up to 10 MB).",
      "The file type is not allowed (documents: PDF, JPEG, PNG or WebP).",
      "The connection dropped.",
    ],
    steps: [["Take the photo again at a smaller size, or compress the file."], ["Save the document as PDF or JPEG."], ["Check your connection and try again."]],
  },
  {
    id: "report-empty",
    problem: "A report or page is empty",
    causes: [
      "No checklists ran in the chosen period or filters.",
      "Another venue is chosen in the filters.",
      "The page is only for businesses that serve food.",
    ],
    steps: [["Widen the dates and clear the filters.", "reports"], ["Choose the right venue, or All venues."]],
  },
  {
    id: "notifications",
    problem: "I do not get notifications or summaries",
    causes: [
      "The channel is switched off in My notifications.",
      "Your WhatsApp number is not linked to an active contact, or WhatsApp is not connected.",
      "You are not among the daily summary's receivers.",
    ],
    steps: [
      ["Open My notifications and switch on WhatsApp, In the app or Email; the notes there say if WhatsApp cannot reach you.", "settings", { page: "my-notifications" }],
      ["Check Settings → Notifications for the daily summary's receivers.", "settings", { page: "notifications" }],
    ],
  },
  {
    id: "tablet",
    problem: "The kitchen tablet does not show a person, or the PIN does not work",
    causes: ["The person has no PIN yet.", "Five wrong PINs locked them for 5 minutes.", "The tablet was revoked or registered to another venue."],
    steps: [
      ["Set the person's PIN in Settings → Kitchen tablets → Staff PINs.", "settings", { page: "kitchen-tablets" }],
      ["Wait 5 minutes after a lock, then try again."],
      ["In Settings → Kitchen tablets, check the tablet is not revoked; set it up again if needed.", "settings", { page: "kitchen-tablets" }],
    ],
  },
  {
    id: "late",
    problem: "Many checklists are late or not done",
    causes: ["Staff missed the WhatsApp message.", "The person is absent or on leave.", "The start time or deadline does not fit the shift."],
    steps: [
      ["In Checklists → Late, press Remind all late.", "checklists", { tab: "late" }],
      ["Reassign the steps inside the checklist, or record leave and delegate tasks in Staff.", "people"],
      ["Change the start time or deadline in Schedules.", "schedules"],
      ["Check the reminders and the escalation ladder in Escalation rules.", "settings", { page: "escalation" }],
    ],
  },
  {
    id: "add-staff",
    problem: "I cannot add a staff member",
    causes: ["There is no venue yet.", "The WhatsApp number is not valid.", "No venue is ticked for the person."],
    steps: [
      ["Add a venue first in Venues & areas.", "properties"],
      ["Enter a 10-digit Indian number, or the number with + and the country code.", "people"],
      ["Tick at least one venue; for someone without WhatsApp, choose Kitchen tablet in their permissions."],
    ],
  },
  {
    id: "loading",
    problem: "A page does not load",
    causes: ["The internet connection is weak or offline.", "The server could not be reached for a moment."],
    steps: [["Check your connection."], ["Press Try again on the page, or reload the browser."], ["If it keeps happening, contact HappyWedz support with the page name."]],
  },
];

const searchWords = (q) =>
  q
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
const matchesAll = (words, texts) => {
  const hay = texts.join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
};

export default function Troubleshooting({ back, go }) {
  const [query, setQuery] = useState("");
  const words = searchWords(query);
  const shown = ITEMS.filter((p) => matchesAll(words, [p.problem, ...p.causes, ...p.steps.map((s) => s[0])]));
  return (
    <>
      <PageHead title="Troubleshooting" subtitle="Common problems, why they happen and how to fix them." onBack={back} backLabel="Settings" />
      <label htmlFor="trouble-q" className="hy-label">Search problems</label>
      <input
        id="trouble-q"
        type="search"
        className="hy-input"
        maxLength={100}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="For example: PIN, WhatsApp, upload"
      />
      <p className="hy-muted hy-small" role="status">{shown.length} {shown.length === 1 ? "problem" : "problems"}</p>
      {shown.length === 0 ? (
        <div className="hy-card">No problem matches your search. Contact HappyWedz support if you are stuck.</div>
      ) : (
        <ul className="hy-list">
          {shown.map((p) => (
            <li key={p.id} style={{ marginBottom: 10 }}>
              <details className="hy-card" style={{ marginBottom: 0 }}>
                <summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 15, minHeight: 32 }}>{p.problem}</summary>
                <h4 className="hy-set-group-title" style={{ marginTop: 12 }}>Possible causes</h4>
                <ul className="hy-small" style={{ paddingLeft: 20, margin: 0 }}>
                  {p.causes.map((c) => <li key={c} style={{ marginBottom: 4 }}>{c}</li>)}
                </ul>
                <h4 className="hy-set-group-title" style={{ marginTop: 12 }}>How to fix it</h4>
                <ol className="hy-small" style={{ paddingLeft: 20, margin: 0 }}>
                  {p.steps.map(([text, section, params]) => (
                    <li key={text} style={{ marginBottom: 4 }}>
                      {text}
                      {section ? (
                        <>
                          {" "}
                          <button type="button" className="hy-link" onClick={() => go(section, params || {})}>Open →</button>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
