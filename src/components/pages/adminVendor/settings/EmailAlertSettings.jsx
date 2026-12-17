import React, { useEffect, useState } from "react";
import { Form, Spinner } from "react-bootstrap";
import axiosInstance from "../../../../services/api/axiosInstance";

// Settings → Notifications: which email alerts the vendor gets.
// GET/PUT /vendor/email-alerts. Every switch is on until the vendor turns it off.
// (Push notifications in the vendor app have their own settings there.)
const ALERTS = [
  {
    key: "leads",
    title: "New enquiries",
    text: "An email with the couple's details when they send you an enquiry.",
  },
  {
    key: "messages",
    title: "New messages",
    text: "When a couple messages you and you have not read it within 2 minutes. At most one email per chat every 30 minutes.",
  },
  {
    key: "reviews",
    title: "New reviews",
    text: "When a couple reviews your business, with their rating and a link to reply.",
  },
];

export default function EmailAlertSettings() {
  const [settings, setSettings] = useState(null);
  const [email, setEmail] = useState("");
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(null); // key being saved
  const [status, setStatus] = useState(null); // { tone: "ok" | "bad", text }

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get("/vendor/email-alerts")
      .then(({ data }) => {
        if (cancelled) return;
        setSettings(data.settings);
        setEmail(data.email || "");
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(
          err.response?.status === 403
            ? "Only the account owner can change these emails."
            : "Could not load your email settings. Refresh the page to try again."
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = async (key, value) => {
    const before = settings;
    setSettings({ ...settings, [key]: value }); // show the change at once
    setSaving(key);
    setStatus(null);
    try {
      const { data } = await axiosInstance.put("/vendor/email-alerts", { [key]: value });
      setSettings(data.settings);
      setStatus({ tone: "ok", text: "Saved" });
    } catch (err) {
      setSettings(before); // put the switch back: nothing was saved
      setStatus({ tone: "bad", text: err.response?.data?.message || "Could not save. Please try again." });
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="email-alert-settings mb-4" aria-labelledby="email-alerts-title">
      <div className="d-flex align-items-baseline justify-content-between gap-3 mb-1">
        <h6 id="email-alerts-title" className="mb-0 fw-semibold">
          Email alerts
        </h6>
        <span
          className={`small ${status?.tone === "bad" ? "vd-text-bad" : "vd-text-ok"}`}
          role="status"
          aria-live="polite"
        >
          {status?.text}
        </span>
      </div>
      <p className="small text-secondary mb-3">
        {email ? (
          <>
            Sent to <strong className="text-body">{email}</strong>.
          </>
        ) : (
          "Sent to your account email."
        )}
      </p>

      {loadError ? (
        <p className="small vd-text-bad mb-0">{loadError}</p>
      ) : !settings ? (
        <div className="py-2">
          <Spinner animation="border" size="sm" role="status">
            <span className="visually-hidden">Loading email settings</span>
          </Spinner>
        </div>
      ) : (
        ALERTS.map((alert) => (
          <div className="notification-item" key={alert.key}>
            <div className="switch-wrapper">
              <div>
                <label htmlFor={`email-alert-${alert.key}`} className="h6 mb-1 d-block">
                  {alert.title}
                </label>
                <small id={`email-alert-${alert.key}-help`} className="text-secondary">
                  {alert.text}
                </small>
              </div>
              <Form.Check
                type="switch"
                id={`email-alert-${alert.key}`}
                aria-describedby={`email-alert-${alert.key}-help`}
                checked={Boolean(settings[alert.key])}
                disabled={saving === alert.key}
                onChange={(e) => toggle(alert.key, e.target.checked)}
              />
            </div>
          </div>
        ))
      )}
    </section>
  );
}
