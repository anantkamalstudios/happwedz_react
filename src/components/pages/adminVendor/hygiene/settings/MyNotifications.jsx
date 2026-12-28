// Settings → My notifications: each summary that reaches you, on / off per
// channel (saved at once). Critical alerts are always on.
// HygieneTrack: GET notifications/preferences, PUT notifications/preferences { type, channel, enabled }.
import React, { useState } from "react";
import { hygieneApi, useLoad, Loaded, PageHead, Alert, Note, errorText } from "./common";

const CHANNELS = [
  ["whatsapp", "WhatsApp"],
  ["in_app", "In the app"],
  ["email", "Email"],
];
const TYPES = {
  submission_summary: ["Submission summaries", "When a checklist of your departments is submitted: compliant items, problems, photos and who submitted it."],
  daily_summary: ["Daily summary", "Once a day for the venues you were chosen for: scores, late checklists, open and critical issues."],
};
const WHATSAPP_REASONS = {
  whatsapp_not_active:
    "WhatsApp cannot reach you yet: your login is not linked to an active WhatsApp contact under Staff. Until it is, you get the summaries in the app (and by email if you turn it on).",
  whatsapp_not_connected: "WhatsApp is not connected for Cleanliness Track yet: you get the summaries in the app (and by email if you turn it on).",
  template_not_approved: "The WhatsApp template is not approved yet: you get the summaries in the app (and by email if you turn it on).",
};

function TypeSection({ entry, onSaved }) {
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const [title, hint] = TYPES[entry.type] || [entry.type, ""];
  const toggle = async (channel, enabled) => {
    setPending(channel);
    setError(null);
    try {
      onSaved(await hygieneApi.put("notifications/preferences", { type: entry.type, channel, enabled }));
    } catch (err) {
      setError(err);
    } finally {
      setPending(null);
    }
  };
  return (
    <section className="hy-card" aria-label={title}>
      <h3 className="hy-set-h3" style={{ marginBottom: 2 }}>{title}</h3>
      <p className="hy-muted hy-small" style={{ marginTop: 0 }}>{hint}</p>
      {error ? <Alert>{errorText(error)}</Alert> : null}
      <ul className="hy-list">
        {CHANNELS.map(([channel, name]) => {
          const c = entry.channels.find((x) => x.channel === channel);
          if (!c) return null;
          return (
            <li key={channel}>
              <label className="hy-set-toggle">
                <input
                  type="checkbox"
                  role="switch"
                  checked={c.enabled}
                  disabled={pending === channel}
                  aria-label={`${title}: ${name}`}
                  onChange={(e) => toggle(channel, e.target.checked)}
                />
                <span>
                  <span style={{ display: "block" }}>{name}</span>
                  <span className="hy-muted" style={{ fontSize: 12 }}>{c.default ? "On by default" : "Off by default"}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function MyNotifications({ back }) {
  const q = useLoad(() => hygieneApi.get("notifications/preferences"), []);
  const [saved, setSaved] = useState(0);
  return (
    <>
      <PageHead title="My notifications" subtitle="Choose how you receive each summary." onBack={back} backLabel="Settings" />
      <Loaded q={q}>
        {(data) => (
          <div style={{ maxWidth: 680 }}>
            {data.types.length === 0 ? (
              <p className="hy-muted hy-small">No summaries are sent to your role.</p>
            ) : (
              <>
                {!data.whatsapp.available && data.whatsapp.reason ? <Note>{WHATSAPP_REASONS[data.whatsapp.reason]}</Note> : null}
                {data.types.map((entry) => (
                  <TypeSection
                    key={entry.type}
                    entry={entry}
                    onSaved={(d) => {
                      q.setData(d);
                      setSaved((n) => n + 1);
                    }}
                  />
                ))}
                <p className="hy-muted hy-small">Emails go to {data.email.address}. WhatsApp messaging powered by Wapzio.</p>
              </>
            )}
            {data.critical_alerts.applies ? (
              <section className="hy-card" style={{ background: "var(--hy-bg)" }}>
                <h3 className="hy-set-h3" style={{ marginBottom: 2 }}>Critical alerts</h3>
                <p className="hy-small" style={{ margin: 0 }}>
                  Always on: sent at once in the app, and on WhatsApp when it can reach you. They cannot be turned off.
                </p>
              </section>
            ) : null}
            <p role="status" className="hy-small" style={{ color: "var(--hy-green)" }}>{saved > 0 ? "Saved." : ""}</p>
          </div>
        )}
      </Loaded>
    </>
  );
}
