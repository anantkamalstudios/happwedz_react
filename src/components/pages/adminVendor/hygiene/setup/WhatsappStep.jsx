// Step 7 of the set-up: Connect WhatsApp (HygieneTrack onboarding/team-steps.tsx WhatsappStep, which shows the same
// three panels as Settings → WhatsApp: whatsapp/connection-panel.tsx AccountStep + RepliesStep, templates-panel.tsx).
// API: GET /whatsapp, POST /whatsapp/connect, POST /whatsapp/test, PUT /whatsapp/api-key, DELETE /whatsapp,
// PUT /whatsapp/webhook-secret, GET /whatsapp/templates, POST /whatsapp/templates/setup|sync.
// HappyWedz venues connect with their WAPZIO API key (the same one as in HappyWedz → WhatsApp settings).
import React, { useCallback, useEffect, useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Heading } from "./setupUi";
import { errText, fieldErrors, when } from "./setupUtil";
import { templateNames } from "../settings/templateNames";
import { sendProgress, sendTemplates, unsentText } from "../settings/sendTemplates";

const TEMPLATE_STATUS = { not_submitted: "Not Submitted", pending: "Pending", approved: "Approved", rejected: "Rejected" };
const STATUS_BADGE = { approved: "hy-badge-green", pending: "hy-badge-amber", rejected: "hy-badge-red" };
const LANG = { en: "English", hi: "Hindi", mr: "Marathi" };

function Chip({ state, children }) {
  const cls = state === "done" ? "hy-badge-green" : state === "action" ? "hy-badge-amber" : "";
  return <span className={`hy-badge ${cls}`}>{children}</span>;
}

function Card({ n, title, intro, state, stateLabel, children }) {
  return (
    <section className="hy-setup-wa" aria-labelledby={`hy-setup-wa-${n}`}>
      <div className="hy-setup-wa-head">
        <span className={`hy-setup-num ${state === "done" ? "is-done" : ""}`} aria-hidden="true">
          {state === "done" ? "✓" : n}
        </span>
        <h3 id={`hy-setup-wa-${n}`}>
          {title}
          {intro && <p>{intro}</p>}
        </h3>
        <Chip state={state}>{stateLabel}</Chip>
      </div>
      {children}
    </section>
  );
}

/** One secret typed in a password field, sent once and never shown again. */
function SecretForm({ id, label, hint, saveLabel, busyLabel, emptyProblem, onSave, onCancel }) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (!value.trim()) {
      setProblem(emptyProblem);
      return;
    }
    setProblem("");
    setBusy(true);
    setError("");
    try {
      await onSave(value.trim());
    } catch (err) {
      const fields = fieldErrors(err);
      if (Object.keys(fields).length) setProblem(Object.values(fields)[0]);
      else setError(errText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form noValidate onSubmit={submit} className="hy-setup-sub-form">
      <Alert>{error}</Alert>
      <div className="hy-field" style={{ marginBottom: 0 }}>
        <label className="hy-label" htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          type="password"
          className="hy-input"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={problem ? true : undefined}
        />
        {hint && <div className="hy-muted hy-small" style={{ marginTop: 4 }}>{hint}</div>}
        {problem && <div className="hy-field-error">{problem}</div>}
      </div>
      <div className="hy-row" style={{ padding: 0, border: 0, flexWrap: "wrap", gap: 8 }}>
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>
          {busy ? busyLabel || "Saving…" : saveLabel}
        </button>
        {onCancel && (
          <button type="button" className="hy-btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function AccountCard({ connection, setConnection, notify }) {
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const connected = connection.connected;

  const act = async (key, request, message) => {
    setBusy(key);
    setError("");
    try {
      const next = await request();
      if (next) setConnection(next);
      setOpen(null);
      if (message) notify(message);
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy("");
    }
  };

  const state = connected ? (connection.status === "connected" ? "done" : "action") : "action";
  return (
    <Card
      n={1}
      title="Connect Your WAPZIO Account"
      intro={
        <>
          {!connected &&
            "In WAPZIO, open API Credentials and create an API key. Paste it here: HygieneTrack checks it with WAPZIO and keeps it encrypted. "}
          WhatsApp messaging powered by WAPZIO.
        </>
      }
      state={state}
      stateLabel={connected ? (connection.status === "connected" ? "Connected" : "Needs Attention") : "Needs Action"}
    >
      {!connected ? (
        connection.can_change ? (
          <>
            <div className="hy-note">Use the same Wapzio API key as in HappyWedz → WhatsApp settings.</div>
            <SecretForm
              id="hy-setup-wa-key"
              label="WAPZIO API Key"
              hint="From the API Credentials tab in WAPZIO."
              saveLabel="Connect WhatsApp"
              busyLabel="Checking With WAPZIO…"
              emptyProblem="Paste the API key."
              onSave={async (apiKey) => {
                setConnection(await hygieneApi.post("whatsapp/connect", { api_key: apiKey, webhook_secret: null }));
                notify("WhatsApp connected");
              }}
            />
          </>
        ) : (
          <p className="hy-small">Only the Owner can connect or change WhatsApp.</p>
        )
      ) : (
        <>
          {connection.last_error && (
            <div className={connection.status === "error" ? "hy-alert" : "hy-note"}>
              WAPZIO's Answer: {connection.last_error}
            </div>
          )}
          {connection.provider !== "meta_direct" && !connection.waba_found && (
            <div className="hy-note">
              WAPZIO did not report a WhatsApp Business Account for this key, so the templates cannot be set up yet.
              Check the account in WAPZIO, then press Test connection.
            </div>
          )}
          <dl className="hy-setup-facts">
            <div>
              <dt>Sender Number</dt>
              <dd>{connection.sender_phone || "Not Reported By WAPZIO"}</dd>
            </div>
            <div>
              <dt>Name In WhatsApp</dt>
              <dd>{connection.display_name || "Not Reported By WAPZIO"}</dd>
            </div>
            <div>
              <dt>Connected On</dt>
              <dd>{when(connection.connected_at)}</dd>
            </div>
            <div>
              <dt>Last Checked</dt>
              <dd>{when(connection.last_checked_at)}</dd>
            </div>
          </dl>
          {connection.can_change && (
            <>
              <Alert>{error}</Alert>
              <div className="hy-setup-pills">
                <button
                  type="button"
                  className="hy-btn"
                  disabled={busy === "test"}
                  onClick={() =>
                    act(
                      "test",
                      () => hygieneApi.post("whatsapp/test", {}),
                      "WAPZIO answered. The connection details are up to date."
                    )
                  }
                >
                  {busy === "test" ? "Testing…" : "Test Connection"}
                </button>
                {connection.provider !== "meta_direct" && (
                  <button
                    type="button"
                    className="hy-btn"
                    aria-expanded={open === "key"}
                    onClick={() => setOpen(open === "key" ? null : "key")}
                  >
                    Replace API Key
                  </button>
                )}
                <button
                  type="button"
                  className="hy-btn"
                  aria-expanded={open === "disconnect"}
                  onClick={() => setOpen("disconnect")}
                >
                  Disconnect
                </button>
              </div>
              {open === "key" && (
                <SecretForm
                  id="hy-setup-wa-replace"
                  label="WAPZIO API Key"
                  saveLabel="Save New Key"
                  emptyProblem="Paste the API key."
                  onCancel={() => setOpen(null)}
                  onSave={async (apiKey) => {
                    setConnection(await hygieneApi.put("whatsapp/api-key", { api_key: apiKey }));
                    setOpen(null);
                    notify("New API key saved");
                  }}
                />
              )}
              {open === "disconnect" && (
                <div className="hy-setup-sub-form" style={{ background: "var(--hy-red-soft)" }}>
                  <p className="hy-small" style={{ margin: 0 }}>
                    Disconnect WhatsApp? HygieneTrack stops sending and receiving WhatsApp messages; the messages already
                    here stay. Nothing changes in your WAPZIO account.
                  </p>
                  <div className="hy-setup-pills">
                    <button
                      type="button"
                      className="hy-btn hy-btn-primary"
                      disabled={busy === "disconnect"}
                      onClick={() =>
                        act(
                          "disconnect",
                          async () => {
                            await hygieneApi.del("whatsapp");
                            return hygieneApi.get("whatsapp");
                          },
                          "WhatsApp disconnected"
                        )
                      }
                    >
                      {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
                    </button>
                    <button type="button" className="hy-btn" onClick={() => setOpen(null)}>
                      Keep Connected
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}

function RepliesCard({ connection, setConnection, notify }) {
  const [replacing, setReplacing] = useState(false);
  const hook = connection.webhook || {};
  const state = !connection.connected
    ? "locked"
    : hook.managed
    ? hook.last_received_at
      ? "done"
      : "waiting"
    : !hook.secret_set
    ? "action"
    : hook.last_received_at
    ? "done"
    : "waiting";
  const label = { done: "Done", action: "Needs Action", waiting: "Waiting", locked: "After Step 1" }[state];
  const received = hook.last_received_at ? `Last event received ${when(hook.last_received_at)}.` : null;

  const copy = () => {
    if (!navigator.clipboard) {
      notify("Could not copy. Select the address and copy it.");
      return;
    }
    navigator.clipboard.writeText(hook.url).then(
      () => notify("Webhook address copied"),
      () => notify("Could not copy. Select the address and copy it.")
    );
  };

  let body;
  if (!connection.connected) {
    body = <p className="hy-muted hy-small">Connect your WAPZIO account first.</p>;
  } else if (hook.managed) {
    body = (
      <>
        <p className="hy-small">
          Meta sends staff replies, photos and delivery updates to HygieneTrack automatically. There is nothing to set
          up.
        </p>
        <p className="hy-small hy-muted">{received || "Waiting for the first event. In WAPZIO, press Send a test."}</p>
        {hook.last_error && <Alert>Last Problem: {hook.last_error}</Alert>}
      </>
    );
  } else if (!hook.url || !connection.can_change) {
    body = <p className="hy-muted hy-small">The Owner sees the webhook address.</p>;
  } else {
    body = (
      <ol className="hy-setup-substeps">
        <li>
          <span className={`hy-setup-num ${hook.secret_set ? "is-done" : ""}`}>{hook.secret_set ? "✓" : 1}</span>
          <div>
            <p className="hy-small" style={{ fontWeight: 600 }}>
              Copy HygieneTrack's webhook address
            </p>
            <div className="hy-setup-copy">
              <code aria-label="HygieneTrack's Webhook Address">{hook.url}</code>
              <button type="button" onClick={copy}>
                Copy address
              </button>
            </div>
          </div>
        </li>
        <li>
          <span className={`hy-setup-num ${hook.secret_set ? "is-done" : ""}`}>{hook.secret_set ? "✓" : 2}</span>
          <div>
            <p className="hy-small" style={{ fontWeight: 600 }}>
              Add it in WAPZIO
            </p>
            <p className="hy-small hy-muted">
              In WAPZIO, open Setup &amp; Integration → Integrations → Connect a website. Paste the address, name it
              HygieneTrack and switch on these two:
            </p>
            <ul className="hy-setup-switches">
              <li>
                <span>
                  Customer messages<small>Staff answers, photos, YES / STOP</small>
                </span>
                <span className="hy-badge hy-badge-green">On</span>
              </li>
              <li>
                <span>
                  Delivery updates<small>Sent, delivered, read or failed</small>
                </span>
                <span className="hy-badge hy-badge-green">On</span>
              </li>
            </ul>
            <p className="hy-small hy-muted">Leave the other switches off. Then press Connect in WAPZIO.</p>
            <p className="hy-small hy-muted">
              Your HappyWedz connection in WAPZIO stays as it is: add HygieneTrack as a second website.
            </p>
          </div>
        </li>
        <li>
          <span className={`hy-setup-num ${hook.secret_set ? "is-done" : ""}`}>{hook.secret_set ? "✓" : 3}</span>
          <div>
            <p className="hy-small" style={{ fontWeight: 600 }}>
              Paste the signing secret WAPZIO shows
            </p>
            {hook.secret_set && !replacing ? (
              <p className="hy-small">
                Signing secret saved.{" "}
                <button type="button" className="hy-link" onClick={() => setReplacing(true)}>
                  Replace Signing Secret
                </button>
              </p>
            ) : (
              <SecretForm
                id="hy-setup-wa-secret"
                label="Webhook Signing Secret"
                hint="WAPZIO shows it once after you press Connect (later under Manage → Advanced settings)."
                saveLabel="Save Secret"
                emptyProblem="Paste the signing secret."
                onCancel={hook.secret_set ? () => setReplacing(false) : undefined}
                onSave={async (secret) => {
                  setConnection(await hygieneApi.put("whatsapp/webhook-secret", { webhook_secret: secret }));
                  setReplacing(false);
                  notify("Signing secret saved");
                }}
              />
            )}
          </div>
        </li>
        <li>
          <span className={`hy-setup-num ${hook.last_received_at ? "is-done" : ""}`}>
            {hook.last_received_at ? "✓" : 4}
          </span>
          <div>
            <p className="hy-small" style={{ fontWeight: 600 }}>
              Check that it works
            </p>
            <p className="hy-small hy-muted">{received || "Waiting for the first event. In WAPZIO, press Send a test."}</p>
            {hook.last_error && <Alert>Last Problem: {hook.last_error}</Alert>}
          </div>
        </li>
      </ol>
    );
  }

  return (
    <Card
      n={2}
      title="Receive Staff Replies"
      intro="So that answers, photos and delivery updates from WhatsApp reach HygieneTrack."
      state={state}
      stateLabel={label}
    >
      {body}
    </Card>
  );
}

function TemplatesCard({ connection, notify, refreshConnection }) {
  const [list, setList] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoadError("");
    try {
      setList(await hygieneApi.get("whatsapp/templates"));
    } catch (err) {
      setLoadError(errText(err, "This page could not be loaded."));
    }
  }, []);
  useEffect(() => {
    if (connection.connected) load();
  }, [connection.connected, load]);

  const [progress, setProgress] = useState(null);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const send = async () => {
    const start = list;
    setBusy("setup");
    setError("");
    setProgress(sendProgress(start, start));
    try {
      const result = await sendTemplates({
        api: hygieneApi,
        start,
        onList: (now) => {
          setList(now);
          setProgress(sendProgress(start, now));
        },
        stopped: () => left.current,
      });
      if (!result) return;
      setError(unsentText(result));
      if (result.sent >= result.total) notify("Templates sent to WAPZIO for approval");
      refreshConnection();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy("");
      setProgress(null);
    }
  };

  const run = async (key, path, message) => {
    setBusy(key);
    setError("");
    try {
      setList(await hygieneApi.post(path, {}));
      notify(message);
      refreshConnection();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy("");
    }
  };

  const templates = list?.templates || [];
  const total = templates.length;
  const approved = templates.filter((x) => x.status === "approved").length;
  const pending = templates.filter((x) => x.status === "pending").length;
  const state = !connection.connected
    ? "locked"
    : total && approved === total
    ? "done"
    : total && approved + pending === total
    ? "waiting"
    : "action";
  const label = { done: "Done", action: "Needs Action", waiting: "Waiting", locked: "After Step 1" }[state];

  let body;
  if (!connection.connected) {
    body = <p className="hy-muted hy-small">Connect WhatsApp first, then set up the templates.</p>;
  } else if (loadError) {
    body = (
      <div>
        <Alert>{loadError}</Alert>
        <button type="button" className="hy-btn hy-btn-sm" onClick={load}>
          Try Again
        </button>
      </div>
    );
  } else if (!list) {
    body = <p className="hy-muted hy-small">Loading…</p>;
  } else {
    body = (
      <>
        <p className="hy-small" style={{ fontWeight: 600, margin: 0 }} aria-live="polite">
          {approved} of {total} approved
          {pending > 0 && <span className="hy-muted" style={{ fontWeight: 400 }}> · {pending} waiting for Meta</span>}
        </p>
        <div className="hy-setup-progress" aria-hidden="true">
          <i style={{ width: `${(approved / Math.max(total, 1)) * 100}%`, background: "var(--hy-green)" }} />
          <i style={{ width: `${(pending / Math.max(total, 1)) * 100}%`, background: "#f59e0b" }} />
        </div>
        <p className="hy-muted hy-small" style={{ margin: "0 0 10px" }}>
          {list.synced_at ? `Statuses read from WAPZIO ${when(list.synced_at)}.` : "Statuses not read from WAPZIO yet."}
        </p>
        <div className="hy-setup-pills">
          <button
            type="button"
            className="hy-btn hy-btn-primary"
            disabled={Boolean(busy)}
            onClick={send}
          >
            {busy === "setup" ? (progress?.total ? `Sending Templates… ${progress.sent} of ${progress.total}` : "Sending To WAPZIO…") : "Set Up Templates"}
          </button>
          <button
            type="button"
            className="hy-btn"
            disabled={Boolean(busy)}
            onClick={() => run("sync", "whatsapp/templates/sync", "Template statuses refreshed")}
          >
            {busy === "sync" ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        {busy === "setup" && (
          <p className="hy-muted hy-small" role="status" style={{ margin: "8px 0 0" }}>This can take a few minutes. Please keep this page open.</p>
        )}
        <Alert>{error}</Alert>
        <ul className="hy-setup-tpl">
          {templateNames(templates).map(([key, name]) => {
            const rows = templates.filter((x) => x.key === key);
            return (
              <li key={key}>
                <span>{name}</span>
                <span className="hy-setup-tpl-langs">
                  {rows.map((r) => (
                    <span
                      key={r.language}
                      className={`hy-badge ${STATUS_BADGE[r.status] || ""}`}
                      title={r.rejection_reason ? `Reason: ${r.rejection_reason}` : r.last_error || undefined}
                    >
                      {LANG[r.language] || r.language}: {TEMPLATE_STATUS[r.status] || r.status}
                    </span>
                  ))}
                </span>
                {rows
                  .filter((r) => (r.status === "rejected" && r.rejection_reason) || (r.status === "not_submitted" && r.last_error))
                  .map((r) => (
                    <small key={`why-${r.language}`} className="hy-setup-tpl-why">
                      {LANG[r.language] || r.language}: {r.status === "rejected" ? `Rejected: ${r.rejection_reason}` : `Not sent: ${r.last_error}`}
                    </small>
                  ))}
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <Card
      n={3}
      title="Get Your Message Templates Approved"
      intro="WhatsApp needs each message that starts a conversation to be an approved template. Cleanliness Track's templates are sent to Meta through your WAPZIO, in English, Hindi and Marathi. Meta decides on each one; this can take up to a day."
      state={state}
      stateLabel={label}
    >
      {body}
    </Card>
  );
}

export default function WhatsappStep({ onBack, onNext, onConnection, notify }) {
  const [connection, setConnectionState] = useState(null);
  const [error, setError] = useState("");

  const setConnection = useCallback(
    (c) => {
      setConnectionState(c);
      onConnection?.(c);
    },
    [onConnection]
  );
  const load = useCallback(async () => {
    setError("");
    try {
      setConnection(await hygieneApi.get("whatsapp"));
    } catch (err) {
      setError(errText(err, "This page could not be loaded."));
    }
  }, [setConnection]);
  useEffect(() => {
    load();
  }, [load]);

  let body;
  if (error && !connection) {
    body = (
      <div className="hy-center">
        <Alert>{error}</Alert>
        <button type="button" className="hy-btn" onClick={load}>
          Try Again
        </button>
      </div>
    );
  } else if (!connection) {
    body = <p className="hy-muted hy-center">Loading…</p>;
  } else {
    body = (
      <>
        <AccountCard connection={connection} setConnection={setConnection} notify={notify} />
        <RepliesCard connection={connection} setConnection={setConnection} notify={notify} />
        <TemplatesCard connection={connection} notify={notify} refreshConnection={load} />
        {!connection.connected && <p className="hy-muted hy-small">Connect WhatsApp to continue, or do this later.</p>}
      </>
    );
  }

  const connected = Boolean(connection?.connected);
  return (
    <section aria-labelledby="hy-setup-whatsapp">
      <Heading
        id="hy-setup-whatsapp"
        step={7}
        title="Connect WhatsApp"
        intro="Paste your WAPZIO API key and webhook signing secret; HygieneTrack checks them and sets up the message templates."
      />
      {body}
      <div className="hy-setup-foot">
        <button type="button" className="hy-btn" onClick={onBack}>
          ← Back
        </button>
        <div className="hy-setup-foot-right">
          {!connected && (
            <button type="button" className="hy-btn" onClick={onNext}>
              Do This Later
            </button>
          )}
          <button type="button" className="hy-btn hy-btn-primary" disabled={!connected} onClick={onNext}>
            Continue →
          </button>
        </div>
      </div>
    </section>
  );
}
