import React, { useCallback, useEffect, useState } from "react";
import { Alert, Form, Spinner } from "react-bootstrap";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { crmApi, errorMessage } from "./crmApi";
import { WhatsAppIcon } from "./ClientExtras";
import { useToast } from "../../../layouts/toasts/Toast";
import "./whatsapp-connect.css";

// Connecting a vendor's WhatsApp provider.
//
// Two fields, pasted from the provider's dashboard. Pressing Connect does not
// just save them: the server calls the provider with them first, so a key that
// is wrong fails here, while the vendor is still looking at the box they
// pasted it into - rather than silently, weeks later, on a quotation a client
// never received.
//
// The key is encrypted on the server and never comes back. Once connected the
// vendor sees the last four characters, which is enough to tell which key they
// used and no use to anybody else.

export default function WhatsAppConnect() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState(null);
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  // The WhatsApp Business Account campaigns are sent from. Wapzio prints it
  // under Message Templates as "CONNECTED WABA ID".
  const [wabaId, setWabaId] = useState("");
  const [savingWaba, setSavingWaba] = useState(false);
  // The signing secret Wapzio shows once, when the vendor adds the address.
  const [webhookSecret, setWebhookSecret] = useState("");
  const [savingWebhook, setSavingWebhook] = useState(false);
  const [copied, setCopied] = useState(false);
  // Saved values sit behind "Change" / "Replace it" so an empty box never looks
  // like something is missing.
  const [editWaba, setEditWaba] = useState(false);
  const [replaceSecret, setReplaceSecret] = useState(false);
  const [showWebhookSetup, setShowWebhookSetup] = useState(false);
  const [error, setError] = useState("");
  // Templates the account cannot send yet. A working key is not enough: Meta
  // has to have approved each message before it can go out.
  const [missing, setMissing] = useState([]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await crmApi.whatsapp();
      setState(data.whatsapp);
      if (data.whatsapp?.baseUrl) setBaseUrl(data.whatsapp.baseUrl);
      setWabaId(data.whatsapp?.wabaId || "");
    } catch (err) {
      setError(errorMessage(err, "Could not check your WhatsApp connection."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const connect = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const data = await crmApi.connectWhatsapp({
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        wabaId: wabaId.trim(),
      });
      setState(data.whatsapp);
      setMissing(data.whatsapp?.missingTemplates || []);
      setApiKey("");
      addToast(data.message || "WhatsApp is connected.", "success");
    } catch (err) {
      setError(errorMessage(err, "Could not connect WhatsApp."));
    } finally {
      setSaving(false);
    }
  };

  const saveWaba = async (event) => {
    event.preventDefault();
    setError("");
    setSavingWaba(true);
    try {
      const data = await crmApi.setWhatsappWaba(wabaId.trim());
      setState(data.whatsapp);
      addToast(data.message || "Saved.", "success");
      return true;
    } catch (err) {
      setError(errorMessage(err, "Could not save that account id."));
      return false;
    } finally {
      setSavingWaba(false);
    }
  };

  const saveWebhook = async (event) => {
    event.preventDefault();
    setError("");
    setSavingWebhook(true);
    try {
      const data = await crmApi.setWhatsappWebhookSecret(webhookSecret.trim());
      setState(data.whatsapp);
      setWebhookSecret("");
      addToast(data.message || "Saved.", "success");
      return true;
    } catch (err) {
      setError(errorMessage(err, "Could not save that signing secret."));
      return false;
    } finally {
      setSavingWebhook(false);
    }
  };

  const copyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(state.webhookUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Some browsers refuse without a user gesture they recognise; the
      // address is on screen and can be selected by hand.
      setError("Could not copy it — select the address and copy it yourself.");
    }
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect WhatsApp? Your quotation and invoice buttons will go back to opening WhatsApp on your phone.")) return;
    setSaving(true);
    try {
      const data = await crmApi.disconnectWhatsapp();
      setState(data.whatsapp);
      setApiKey("");
      addToast("WhatsApp is disconnected.", "success");
    } catch (err) {
      setError(errorMessage(err, "Could not disconnect WhatsApp."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex align-items-center gap-2 text-muted small py-2">
        <Spinner animation="border" size="sm" /> Checking your WhatsApp connection…
      </div>
    );
  }

  const connected = state?.connected;
  const broken = state && state.connected === false && state.baseUrl;
  const when = (v) =>
    new Date(v).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  // One line per thing that has to be working, each with its own state, so a
  // vendor can see at a glance what is on and what still needs doing.
  const sendingOk = !state?.lastError && missing.length === 0;
  const previewsOk = Boolean(state?.wabaId);
  const repliesOk = Boolean(state?.webhookReady) && !state?.webhookLastError;

  return (
    <div className="wa-connect">
      {error && (
        <Alert variant="danger" className="py-2 px-3 small" onClose={() => setError("")} dismissible>
          {error}
        </Alert>
      )}

      {/* The same row Instagram uses above: what it is, whether it is on, and
          the one action. */}
      <div className="wa-head">
        <span className="wa-logo" aria-hidden="true">
          <WhatsAppIcon size={22} />
        </span>
        <div className="wa-head-text">
          <div className="wa-head-name">
            WhatsApp
            {connected ? (
              <span className="wa-pill wa-pill-on">
                <span className="wa-dot" aria-hidden="true" /> Connected
              </span>
            ) : broken ? (
              <span className="wa-pill wa-pill-warn">Needs attention</span>
            ) : (
              <span className="wa-pill">Not connected</span>
            )}
          </div>
          <div className="wa-head-sub">
            {connected
              ? state.phoneNumber
                ? `Messages go out from ${state.phoneNumber}`
                : `Through Wapzio · key ending ${String(state.apiKeyMasked || "").slice(-4)}`
              : "Until you connect, the WhatsApp buttons open WhatsApp on your phone."}
          </div>
        </div>
        {connected && (
          <button type="button" className="vd-btn vd-btn-ghost vd-btn-sm wa-disconnect" onClick={disconnect} disabled={saving}>
            Disconnect
          </button>
        )}
      </div>

      {connected ? (
        <ul className="wa-checks">
          {/* 1. Sending */}
          <li className={sendingOk ? "is-ok" : "is-warn"}>
            <StatusIcon ok={sendingOk} />
            <div className="wa-check-body">
              <div className="wa-check-title">Sending quotations, invoices and receipts</div>
              {sendingOk ? (
                <div className="wa-check-text">Working.</div>
              ) : (
                <div className="wa-check-text wa-warn-text">
                  {state.lastError && <>The last message did not go through: {state.lastError}. </>}
                  {missing.length > 0 && (
                    <>
                      Still to create in Wapzio and get approved by Meta: <strong>{missing.join(", ")}</strong>.
                    </>
                  )}
                </div>
              )}
            </div>
          </li>

          {/* 2. Template previews (WABA id) */}
          <li className={previewsOk ? "is-ok" : "is-warn"}>
            <StatusIcon ok={previewsOk} />
            <div className="wa-check-body">
              <div className="wa-check-title">Message previews</div>
              {previewsOk && !editWaba ? (
                <div className="wa-check-text">
                  Account ID <span className="wa-mono">{state.wabaId}</span>
                  <button type="button" className="wa-link" onClick={() => setEditWaba(true)}>
                    Change
                  </button>
                </div>
              ) : (
                <Form onSubmit={async (e) => { if (await saveWaba(e)) setEditWaba(false); }} className="wa-inline-form">
                  <div className="wa-check-text">
                    {previewsOk
                      ? "Paste the new account ID."
                      : "Off: add your WhatsApp Business Account ID so your message templates show a preview. Sending works without it."}{" "}
                    In Wapzio it is the number beside <em>CONNECTED WABA ID</em> on the Message Templates page.
                  </div>
                  <div className="wa-field-row">
                    <Form.Control
                      type="text"
                      size="sm"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      placeholder="e.g. 1234567890123456"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label="WhatsApp Business Account ID"
                    />
                    <button type="submit" className="vd-btn vd-btn-primary vd-btn-sm" disabled={savingWaba || !wabaId.trim()}>
                      {savingWaba ? "Saving…" : "Save"}
                    </button>
                    {previewsOk && (
                      <button type="button" className="vd-btn vd-btn-outline vd-btn-sm" onClick={() => { setWabaId(state.wabaId); setEditWaba(false); }}>
                        Cancel
                      </button>
                    )}
                  </div>
                </Form>
              )}
            </div>
          </li>

          {/* 3. Replies and delivery reports (webhook) */}
          <li className={repliesOk ? "is-ok" : "is-warn"}>
            <StatusIcon ok={repliesOk} />
            <div className="wa-check-body">
              <div className="wa-check-title">Client replies and delivery ticks</div>
              {state.webhookReady ? (
                <div className="wa-check-text">
                  {state.webhookLastAt
                    ? `On. Last update from Wapzio ${when(state.webhookLastAt)}.`
                    : "On. Nothing has arrived yet: send yourself a WhatsApp message to test it."}
                  <button type="button" className="wa-link" onClick={() => setShowWebhookSetup((v) => !v)} aria-expanded={showWebhookSetup}>
                    {showWebhookSetup ? "Hide set-up" : "Set-up details"}
                  </button>
                </div>
              ) : (
                <div className="wa-check-text">
                  Off: replies stay in Wapzio and sent messages never show as delivered or read. Two steps turn it on.
                </div>
              )}
              {state.webhookLastError && (
                <div className="wa-check-text wa-warn-text">The last update from Wapzio could not be handled: {state.webhookLastError}</div>
              )}

              {(!state.webhookReady || showWebhookSetup) && (
                <ol className="wa-steps">
                  <li>
                    <div className="wa-check-text">
                      In Wapzio, open <em>Setup &amp; Integration → Integrations → Connect a website</em>, paste this address, and turn on{" "}
                      <em>Incoming message</em> and <em>Message status</em>.
                    </div>
                    <div className="wa-field-row">
                      <code className="wa-url" title={state.webhookUrl || ""}>{state.webhookUrl || "—"}</code>
                      <button type="button" className="vd-btn vd-btn-outline vd-btn-sm" onClick={copyWebhookUrl} disabled={!state.webhookUrl}>
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </li>
                  <li>
                    <div className="wa-check-text">
                      Wapzio then shows a <strong>signing secret</strong> once. It proves an update really came from Wapzio.
                    </div>
                    {state.webhookReady && !replaceSecret ? (
                      <div className="wa-check-text">
                        <span className="wa-saved">Secret saved</span>
                        <button type="button" className="wa-link" onClick={() => setReplaceSecret(true)}>
                          Replace it
                        </button>
                      </div>
                    ) : (
                      <Form onSubmit={async (e) => { if (await saveWebhook(e)) setReplaceSecret(false); }} className="wa-field-row">
                        <Form.Control
                          type="password"
                          size="sm"
                          value={webhookSecret}
                          onChange={(e) => setWebhookSecret(e.target.value)}
                          placeholder="Paste the signing secret (starts with whsec_)"
                          autoComplete="new-password"
                          aria-label="Signing secret"
                        />
                        <button type="submit" className="vd-btn vd-btn-primary vd-btn-sm" disabled={savingWebhook || !webhookSecret.trim()}>
                          {savingWebhook ? "Saving…" : "Save secret"}
                        </button>
                        {state.webhookReady && (
                          <button type="button" className="vd-btn vd-btn-outline vd-btn-sm" onClick={() => { setWebhookSecret(""); setReplaceSecret(false); }}>
                            Cancel
                          </button>
                        )}
                      </Form>
                    )}
                  </li>
                </ol>
              )}

              {/* What Wapzio actually sent, and what became of it. Both ends
                  can report success while a message goes nowhere, so this is
                  the record to check when something is missing. */}
              {state.webhookLog?.length ? (
                <details className="wa-log">
                  <summary>Recent updates from Wapzio ({state.webhookLog.length})</summary>
                  <div className="wa-log-list">
                    {state.webhookLog.map((e, i) => (
                      <div key={i}>
                        {new Date(e.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", second: "2-digit" })}
                        {" · "}
                        {e.event} → {e.kind} → {e.outcome}
                        {e.why ? ` (${e.why})` : ""}
                        {e.from ? ` · from ${e.from}` : ""}
                        {e.to ? ` · to ${e.to}` : ""}
                        {e.status ? ` · ${e.status}` : ""}
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
          </li>
        </ul>
      ) : (
        <Form onSubmit={connect} className="wa-connect-form">
          {broken && (
            <Alert variant="warning" className="py-2 px-3 small">
              Your WhatsApp connection stopped working{state.lastError ? `: ${state.lastError}` : "."} Paste your API key again to reconnect.
            </Alert>
          )}
          <p className="wa-check-text mb-3">
            Paste these from your WhatsApp provider&apos;s API Credentials page. We test them with the provider before saving.
          </p>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">Base URL</Form.Label>
            <Form.Control
              type="text"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.wapzio.com"
              autoComplete="off"
              required
            />
            <Form.Text className="text-muted">Usually https://api.wapzio.com</Form.Text>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">API key</Form.Label>
            <Form.Control
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Paste your API key"
              autoComplete="new-password"
              required
            />
            <Form.Text className="text-muted">Stored encrypted. It is never shown again after you connect.</Form.Text>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="small fw-semibold">
              WhatsApp Business Account ID <span className="text-muted fw-normal">(optional)</span>
            </Form.Label>
            <Form.Control
              type="text"
              value={wabaId}
              onChange={(e) => setWabaId(e.target.value)}
              placeholder="e.g. 1234567890123456"
              inputMode="numeric"
              autoComplete="off"
            />
            <Form.Text className="text-muted">
              Lets your message templates show a preview. You can add it later.
            </Form.Text>
          </Form.Group>
          <button type="submit" className="vd-btn vd-btn-primary" disabled={saving || !baseUrl.trim() || !apiKey.trim()}>
            {saving ? (
              <>
                <Spinner animation="border" size="sm" /> Checking your details…
              </>
            ) : (
              <>
                <WhatsAppIcon size={16} /> Connect WhatsApp
              </>
            )}
          </button>
        </Form>
      )}
    </div>
  );
}

/** Green tick when a part is working, amber warning when it needs something. */
function StatusIcon({ ok }) {
  return ok ? (
    <CheckCircle2 size={18} className="wa-check-icon" aria-label="Working" />
  ) : (
    <TriangleAlert size={18} className="wa-check-icon" aria-label="Needs attention" />
  );
}
