// Settings → WhatsApp. HygieneTrack sends staff their checklists from the
// venue's own Wapzio number, in three steps: 1 the Wapzio account (API key),
// 2 staff replies (webhook address + signing secret), 3 message templates.
// HygieneTrack: GET whatsapp, POST whatsapp/connect, POST whatsapp/test,
// PUT whatsapp/api-key, PUT whatsapp/webhook-secret, DELETE whatsapp,
// GET whatsapp/templates, POST whatsapp/templates/setup, POST whatsapp/templates/sync.
// "Connect with Meta" (Facebook Embedded Signup) needs HygieneTrack's own
// website, so it is not offered here; a Meta connection is still shown.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  hygieneApi,
  useLoad,
  Loaded,
  PageHead,
  Field,
  Alert,
  Note,
  Success,
  errorText,
  fieldErrors,
  fmtDateTime,
} from "./common";
import { templateNames } from "./templateNames";
import { sendProgress, sendTemplates, unsentText } from "./sendTemplates";

const WHATSAPP_SETTINGS_URL = "/vendor-dashboard/vendor-whatsapp";

function accountState(c) {
  if (!c.connected) return "action";
  return c.status === "connected" ? "done" : "action";
}
function repliesState(c) {
  if (!c.connected) return "locked";
  if (c.webhook.managed) return c.webhook.last_received_at ? "done" : "waiting";
  if (!c.webhook.secret_set) return "action";
  return c.webhook.last_received_at ? "done" : "waiting";
}
function templatesState(c, list) {
  if (!c.connected) return "locked";
  if (!list || list.templates.length === 0) return "action";
  const approved = list.templates.filter((x) => x.status === "approved").length;
  if (approved === list.templates.length) return "done";
  if (list.templates.some((x) => x.status === "not_submitted" || x.status === "rejected")) return "action";
  return "waiting";
}
const STATE_LABEL = { done: "Done", action: "Needs action", waiting: "Waiting", locked: "After step 1" };
const STATE_TONE = { done: "hy-badge-green", action: "hy-badge-amber", waiting: "", locked: "" };

/** True for an address Wapzio can reach (public https only). */
function isPublicAddress(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

function StepCard({ n, title, intro, state, stateLabel, children }) {
  return (
    <section className="hy-card" style={state === "locked" ? { opacity: 0.75 } : undefined}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <span className={`hy-set-step ${state === "done" ? "is-done" : state === "action" ? "is-action" : ""}`} aria-hidden="true">
          {state === "done" ? "✓" : n}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="hy-set-head-row" style={{ alignItems: "center" }}>
            <h3 className="hy-set-h3" style={{ margin: 0 }}>{title}</h3>
            <span className={`hy-badge ${STATE_TONE[state]}`}>{stateLabel || STATE_LABEL[state]}</span>
          </div>
          {intro ? <div className="hy-muted hy-small" style={{ marginTop: 4 }}>{intro}</div> : null}
        </div>
      </div>
      <div style={{ marginTop: 14 }}>{children}</div>
    </section>
  );
}

/** One secret saved or replaced in place. */
function SecretForm({ id, label, hint, saveLabel, emptyProblem, onSave, onCancel }) {
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const server = fieldErrors(error);
  const fieldError = problem || Object.values(server)[0];
  return (
    <form
      noValidate
      className="hy-set-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!value.trim()) {
          setProblem(emptyProblem);
          return;
        }
        setProblem("");
        setBusy(true);
        setError(null);
        try {
          await onSave(value.trim());
        } catch (err) {
          setError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && Object.keys(server).length === 0 ? <Alert>{errorText(error)}</Alert> : null}
      <Field label={label} htmlFor={id} hint={hint} error={fieldError}>
        <input id={id} type="password" autoComplete="off" spellCheck={false} className="hy-input" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <div className="hy-set-inline">
        <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : saveLabel}</button>
        {onCancel ? <button type="button" className="hy-btn" onClick={onCancel}>Cancel</button> : null}
      </div>
    </form>
  );
}

function SameNumberHint() {
  return (
    <Note>
      Use the same Wapzio account and API key you connected in{" "}
      <Link to={WHATSAPP_SETTINGS_URL} style={{ color: "inherit", fontWeight: 700 }}>HappyWedz → WhatsApp</Link>. Your staff then get
      their checklists from the same WhatsApp number, and their replies stay out of your client chats.
    </Note>
  );
}

function ConnectForm({ onDone, notify }) {
  const [apiKey, setApiKey] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const server = fieldErrors(error);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!apiKey.trim()) {
          setProblem("Paste the API key.");
          return;
        }
        setProblem("");
        setBusy(true);
        setError(null);
        try {
          const data = await hygieneApi.post("whatsapp/connect", { api_key: apiKey.trim(), webhook_secret: null });
          notify("WhatsApp connected");
          onDone(data);
        } catch (err) {
          setError(err);
        } finally {
          setBusy(false);
        }
      }}
    >
      <SameNumberHint />
      {error && Object.keys(server).length === 0 ? <Alert>{errorText(error)}</Alert> : null}
      {error && Object.keys(server).length > 0 ? <Alert>Some fields need a change. See the messages below.</Alert> : null}
      <Field label="Wapzio API key" htmlFor="wapzio-api-key" hint="From the API Credentials tab in Wapzio." error={problem || server.api_key}>
        <input id="wapzio-api-key" type="password" autoComplete="off" spellCheck={false} className="hy-input" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
      </Field>
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Checking with Wapzio…" : "Connect WhatsApp"}</button>
    </form>
  );
}

function AccountStep({ c, setC, notify }) {
  const [open, setOpen] = useState(null); // "key" | "disconnect"
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const meta = c.provider === "meta_direct";
  const state = accountState(c);

  const act = async (name, fn) => {
    setBusy(name);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err);
    } finally {
      setBusy("");
    }
  };

  return (
    <StepCard
      n={1}
      title={meta ? "Your WhatsApp account (Meta)" : "Connect your Wapzio account"}
      intro={
        <>
          {!c.connected ? (
            <span style={{ display: "block" }}>
              In Wapzio, open API Credentials and create an API key (or use the one you already have). Paste it here:
              it is checked with Wapzio and kept encrypted.
            </span>
          ) : null}
          <span style={{ display: "block" }}>WhatsApp messaging powered by Wapzio.</span>
        </>
      }
      state={state}
      stateLabel={c.connected ? (c.status === "connected" ? "Connected" : "Needs attention") : "Needs action"}
    >
      {!c.connected ? (
        c.can_change ? (
          <ConnectForm notify={notify} onDone={(data) => setC(data)} />
        ) : (
          <p className="hy-small">Only the owner can connect or change WhatsApp.</p>
        )
      ) : (
        <>
          {c.last_error ? (
            c.status === "error" ? <Alert>Wapzio's answer: {c.last_error}</Alert> : <Note>Wapzio's answer: {c.last_error}</Note>
          ) : null}
          {!meta && !c.waba_found ? (
            <Note>
              Wapzio did not report a WhatsApp Business Account for this key, so the templates cannot be set up yet. Check the
              account in Wapzio, then press Test connection.
            </Note>
          ) : null}
          <dl className="hy-set-kv hy-set-panel">
            {c.provider ? (<><dt>Connected through</dt><dd>{meta ? "Meta (direct)" : "Wapzio API key"}</dd></>) : null}
            <dt>Sender number</dt>
            <dd>{c.sender_phone || "Not reported by Wapzio"}</dd>
            <dt>Name in WhatsApp</dt>
            <dd>{c.display_name || "Not reported by Wapzio"}</dd>
            <dt>Connected on</dt>
            <dd>{c.connected_at ? fmtDateTime(c.connected_at) : "Never"}</dd>
            <dt>Last checked</dt>
            <dd>{c.last_checked_at ? fmtDateTime(c.last_checked_at) : "Never"}</dd>
          </dl>
          {c.can_change ? (
            <>
              {error ? <Alert>{errorText(error)}</Alert> : null}
              <div className="hy-set-inline" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="hy-btn"
                  disabled={!!busy}
                  onClick={() =>
                    act("test", async () => {
                      setC(await hygieneApi.post("whatsapp/test", {}));
                      notify("Wapzio answered. The connection details are up to date.");
                    })
                  }
                >
                  {busy === "test" ? "Testing…" : "Test connection"}
                </button>
                {!meta ? (
                  <button type="button" className="hy-btn" aria-expanded={open === "key"} onClick={() => setOpen(open === "key" ? null : "key")}>
                    Replace API key
                  </button>
                ) : null}
                <button type="button" className="hy-btn" aria-expanded={open === "disconnect"} onClick={() => setOpen("disconnect")}>
                  Disconnect
                </button>
              </div>
              {open === "key" ? (
                <div style={{ marginTop: 12 }}>
                  <SecretForm
                    id="replace-key"
                    label="Wapzio API key"
                    saveLabel="Save new key"
                    emptyProblem="Paste the API key."
                    onSave={async (v) => {
                      setC(await hygieneApi.put("whatsapp/api-key", { api_key: v }));
                      setOpen(null);
                      notify("New API key saved");
                    }}
                    onCancel={() => setOpen(null)}
                  />
                </div>
              ) : null}
              {open === "disconnect" ? (
                <div className="hy-set-panel hy-set-danger" role="group" aria-label="Disconnect" style={{ marginTop: 12 }}>
                  <p className="hy-small" style={{ marginTop: 0 }}>
                    Disconnect WhatsApp? Cleanliness Track stops sending and receiving WhatsApp messages; the messages already here stay.
                    Nothing changes in your Wapzio account.
                  </p>
                  <div className="hy-set-inline">
                    <button
                      type="button"
                      className="hy-btn hy-set-btn-danger"
                      disabled={!!busy}
                      onClick={() =>
                        act("disconnect", async () => {
                          await hygieneApi.del("whatsapp");
                          setOpen(null);
                          notify("WhatsApp disconnected");
                          setC(await hygieneApi.get("whatsapp"));
                        })
                      }
                    >
                      {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
                    </button>
                    <button type="button" className="hy-btn" onClick={() => setOpen(null)}>Keep connected</button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </StepCard>
  );
}

function SubStep({ n, done, title, children }) {
  return (
    <li style={{ display: "flex", gap: 10, marginBottom: 14 }}>
      <span className={`hy-set-step hy-set-step-sm ${done ? "is-done" : ""}`} aria-hidden="true">{done ? "✓" : n}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontWeight: 600, fontSize: 14, margin: "2px 0 8px" }}>{title}</p>
        {children}
      </div>
    </li>
  );
}

function RepliesStep({ c, setC, notify }) {
  const [replacing, setReplacing] = useState(false);
  const state = repliesState(c);
  const hook = c.webhook;
  const received = hook.last_received_at ? (
    <p className="hy-small" style={{ color: "var(--hy-green)", fontWeight: 600, margin: 0 }}>Last event received {fmtDateTime(hook.last_received_at)}.</p>
  ) : (
    <p className="hy-muted hy-small" style={{ margin: 0 }}>Waiting for the first event. In Wapzio, press Send a test.</p>
  );

  return (
    <StepCard n={2} title="Receive staff replies" intro="So that answers, photos and delivery updates from WhatsApp reach Cleanliness Track." state={state}>
      {!c.connected ? (
        <p className="hy-muted hy-small" style={{ margin: 0 }}>Connect your Wapzio account first.</p>
      ) : hook.managed ? (
        <>
          <p className="hy-small" style={{ marginTop: 0 }}>
            Meta sends staff replies, photos and delivery updates to Cleanliness Track automatically. There is nothing to set up.
          </p>
          {received}
          {hook.last_error ? <Alert>Last problem: {hook.last_error}</Alert> : null}
        </>
      ) : !hook.url || !c.can_change ? (
        <p className="hy-muted hy-small" style={{ margin: 0 }}>The owner sees the webhook address.</p>
      ) : (
        <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
          <SubStep n={1} done={hook.secret_set} title="Copy the Cleanliness Track webhook address">
            <div className="hy-set-copy">
              <code className="hy-set-code" aria-label="Cleanliness Track webhook address">{hook.url}</code>
              <button
                type="button"
                className="hy-btn hy-btn-primary"
                onClick={() =>
                  navigator.clipboard.writeText(hook.url).then(
                    () => notify("Webhook address copied"),
                    () => notify("Could not copy. Select the address and copy it.")
                  )
                }
              >
                Copy address
              </button>
            </div>
            {!isPublicAddress(hook.url) ? (
              <Note>This address is not reachable from the internet, so Wapzio cannot deliver to it yet.</Note>
            ) : null}
          </SubStep>
          <SubStep n={2} done={hook.secret_set} title="Add it in Wapzio">
            <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
              In Wapzio, open Setup &amp; Integration → Integrations → Connect a website. Add it as a new website (keep the
              HappyWedz one you already have), name it Cleanliness Track and switch on these two:
            </p>
            <ul className="hy-list hy-set-panel" style={{ padding: "0 12px" }}>
              {[
                ["Customer messages", "Staff answers, photos, YES / STOP"],
                ["Delivery updates", "Sent, delivered, read or failed"],
              ].map(([a, b]) => (
                <li key={a} className="hy-row" style={{ justifyContent: "space-between" }}>
                  <span>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{a}</span>
                    <span className="hy-muted" style={{ fontSize: 12 }}>{b}</span>
                  </span>
                  <span className="hy-badge hy-badge-green">On</span>
                </li>
              ))}
            </ul>
            <p className="hy-muted" style={{ fontSize: 12, margin: "6px 0 0" }}>Leave the other switches off. Then press Connect in Wapzio.</p>
          </SubStep>
          <SubStep n={3} done={hook.secret_set} title="Paste the signing secret Wapzio shows">
            {hook.secret_set && !replacing ? (
              <p className="hy-small hy-set-inline" style={{ margin: 0 }}>
                Signing secret saved.
                <button type="button" className="hy-link" onClick={() => setReplacing(true)}>Replace signing secret</button>
              </p>
            ) : (
              <SecretForm
                id={hook.secret_set ? "replace-secret" : "save-secret"}
                label="Webhook signing secret"
                hint="Wapzio shows it once after you press Connect (later under Manage → Advanced settings)."
                saveLabel="Save secret"
                emptyProblem="Paste the signing secret."
                onSave={async (v) => {
                  setC(await hygieneApi.put("whatsapp/webhook-secret", { webhook_secret: v }));
                  setReplacing(false);
                  notify("Signing secret saved");
                }}
                onCancel={hook.secret_set ? () => setReplacing(false) : undefined}
              />
            )}
          </SubStep>
          <SubStep n={4} done={hook.last_received_at !== null} title="Check that it works">
            {received}
            {hook.last_error ? <Alert>Last problem: {hook.last_error}</Alert> : null}
          </SubStep>
        </ol>
      )}
    </StepCard>
  );
}

const LANGUAGES = [
  ["en", "English"],
  ["hi", "Hindi"],
  ["mr", "Marathi"],
];
const T_STATUS = {
  not_submitted: ["Not submitted", ""],
  pending: ["Pending", "hy-badge-amber"],
  approved: ["Approved", "hy-badge-green"],
  rejected: ["Rejected", "hy-badge-red"],
};
const TBadge = ({ s }) => <span className={`hy-badge ${(T_STATUS[s] || ["", ""])[1]}`}>{(T_STATUS[s] || [s])[0]}</span>;

function TemplateRow({ name, tkey, rows }) {
  const [open, setOpen] = useState(false);
  const problem = rows.some((x) => x.status === "rejected" || (x.status === "not_submitted" && x.last_error));
  return (
    <li className="hy-set-item" style={{ display: "block" }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="hy-set-tpl-row">
        <span style={{ minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>
            {open ? "▾" : "›"} {name}
            {problem ? <span className="hy-badge hy-badge-red" style={{ marginLeft: 6 }}>Has a problem</span> : null}
          </span>
          <span className="hy-muted" style={{ display: "block", fontSize: 11, fontFamily: "monospace" }}>{tkey}</span>
        </span>
        <span className="hy-set-inline">
          {rows.map((x) => (
            <span key={x.language} className="hy-set-inline" style={{ gap: 4 }}>
              <span className="hy-muted" style={{ fontSize: 12 }}>{(LANGUAGES.find((l) => l[0] === x.language) || [0, x.language])[1]}</span>
              <TBadge s={x.status} />
            </span>
          ))}
        </span>
      </button>
      {open ? (
        <div className="hy-grid" style={{ marginTop: 10 }}>
          {rows.map((x) => {
            const known = ["approved", "rejected", "pending"].includes(x.wapzio_status || "");
            return (
              <div key={x.language}>
                <div className="hy-set-inline">
                  <strong style={{ fontSize: 14 }}>{(LANGUAGES.find((l) => l[0] === x.language) || [0, x.language])[1]}</strong>
                  <TBadge s={x.status} />
                </div>
                {x.status === "rejected" && x.rejection_reason ? <p className="hy-small" style={{ color: "var(--hy-red)", margin: "4px 0" }}>Reason: {x.rejection_reason}</p> : null}
                {x.wapzio_status && !known ? <p className="hy-muted hy-small" style={{ margin: "4px 0" }}>Wapzio says: {x.wapzio_status}</p> : null}
                {x.status === "not_submitted" && x.last_error ? <p className="hy-small" style={{ color: "var(--hy-red)", margin: "4px 0" }}>Not sent: {x.last_error}</p> : null}
                <p lang={x.language} className="hy-set-panel hy-small" style={{ whiteSpace: "pre-wrap", margin: "6px 0" }}>{x.body}</p>
                {x.buttons?.length ? <p className="hy-muted" style={{ fontSize: 12, margin: 0 }}>Buttons: {x.buttons.join(", ")}</p> : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </li>
  );
}

function TemplatesStep({ c, list, notify, reloadConnection }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const [unsent, setUnsent] = useState("");
  const [progress, setProgress] = useState(null);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const state = templatesState(c, list.data);
  const send = async () => {
    const start = list.data;
    setBusy("setup");
    setError(null);
    setUnsent("");
    setProgress(sendProgress(start, start));
    try {
      const result = await sendTemplates({
        api: hygieneApi,
        start,
        onList: (now) => {
          list.setData(now);
          setProgress(sendProgress(start, now));
        },
        stopped: () => left.current,
      });
      if (!result) return;
      setUnsent(unsentText(result));
      if (result.sent >= result.total) notify("Templates sent to Wapzio for approval");
      reloadConnection();
    } catch (err) {
      setError(err);
    } finally {
      setBusy("");
      setProgress(null);
    }
  };
  const run = async (name, path, done) => {
    setBusy(name);
    setError(null);
    setUnsent("");
    try {
      list.setData(await hygieneApi.post(path, {}));
      notify(done);
      reloadConnection();
    } catch (err) {
      setError(err);
    } finally {
      setBusy("");
    }
  };

  let body;
  if (!c.connected) body = <p className="hy-muted hy-small" style={{ margin: 0 }}>Connect WhatsApp first, then set up the templates.</p>;
  // Right after connecting, the list is not loading yet and has no data: that is "Loading…" too.
  else if (!list.data && !list.error) body = <p className="hy-muted hy-small">Loading…</p>;
  else if (list.error && !list.data) {
    body = (
      <div>
        <Alert>{errorText(list.error)}</Alert>
        <button type="button" className="hy-btn" onClick={() => list.reload()}>Try again</button>
      </div>
    );
  } else {
    const data = list.data;
    const total = data.templates.length;
    const approved = data.templates.filter((x) => x.status === "approved").length;
    const pending = data.templates.filter((x) => x.status === "pending").length;
    body = (
      <>
        <div className="hy-set-head-row" style={{ alignItems: "baseline" }}>
          <p style={{ fontWeight: 600, fontSize: 14, margin: 0 }} aria-live="polite">
            {approved} of {total} approved
            {pending > 0 ? <span className="hy-muted" style={{ fontWeight: 400 }}> · {pending} waiting for Meta</span> : null}
          </p>
          <p className="hy-muted" style={{ fontSize: 12, margin: 0 }}>
            {data.synced_at ? `Statuses read from Wapzio ${fmtDateTime(data.synced_at)}.` : "Statuses not read from Wapzio yet."}
          </p>
        </div>
        <div className="hy-rep-bar" aria-hidden="true" style={{ display: "flex", margin: "8px 0 12px" }}>
          <span style={{ width: `${(approved / Math.max(total, 1)) * 100}%`, background: "var(--hy-green)", borderRadius: 0 }} />
          <span style={{ width: `${(pending / Math.max(total, 1)) * 100}%`, background: "#f0a020", borderRadius: 0 }} />
        </div>
        <div className="hy-set-inline">
          <button type="button" className="hy-btn hy-btn-primary" disabled={!!busy} onClick={send}>
            {busy === "setup" ? (progress?.total ? `Sending templates… ${progress.sent} of ${progress.total}` : "Sending to Wapzio…") : "Set up templates"}
          </button>
          <button type="button" className="hy-btn" disabled={!!busy} onClick={() => run("sync", "whatsapp/templates/sync", "Template statuses refreshed")}>
            {busy === "sync" ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        {busy === "setup" ? (
          <p className="hy-muted hy-small" role="status" style={{ margin: "8px 0 0" }}>This can take a few minutes. Please keep this page open.</p>
        ) : null}
        {error ? <Alert>{errorText(error)}</Alert> : null}
        {unsent ? <Alert>{unsent}</Alert> : null}
        <ul className="hy-list" style={{ marginTop: 8 }}>
          {templateNames(data.templates).map(([key, name]) => {
            const rows = LANGUAGES.map(([l]) => data.templates.find((x) => x.key === key && x.language === l)).filter(Boolean);
            return <TemplateRow key={key} name={name} tkey={key} rows={rows} />;
          })}
        </ul>
      </>
    );
  }

  return (
    <StepCard
      n={3}
      title="Get your message templates approved"
      intro="WhatsApp needs each message that starts a conversation to be an approved template. Cleanliness Track's templates are sent to Meta through your Wapzio, in English, Hindi and Marathi. Meta decides on each one; this can take up to a day."
      state={state}
    >
      {body}
    </StepCard>
  );
}

function Progress({ c, list, go }) {
  const approved = list.data?.templates.filter((x) => x.status === "approved").length || 0;
  const total = list.data?.templates.length || 24;
  const items = [
    { label: "Wapzio account", state: accountState(c), note: c.connected ? c.sender_phone || "Done" : "Paste your API key" },
    {
      label: "Staff replies",
      state: repliesState(c),
      note: { done: "Receiving", action: "Signing secret missing", waiting: "Waiting for the first event", locked: "After step 1" }[repliesState(c)],
    },
    { label: "Message templates", state: templatesState(c, list.data), note: c.connected ? `${approved} of ${total} approved` : "After step 1" },
  ];
  const done = items.filter((i) => i.state === "done").length;
  return (
    <aside className="hy-card" aria-label="WhatsApp setup">
      <h3 className="hy-set-h3" style={{ marginBottom: 2 }}>WhatsApp setup</h3>
      <p className="hy-muted" style={{ fontSize: 12, margin: "0 0 8px" }}>{done} of {items.length} steps done</p>
      <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {items.map((i, n) => (
          <li key={i.label} style={{ display: "flex", gap: 10, alignItems: "center", padding: "6px 0" }}>
            <span className={`hy-set-step hy-set-step-sm ${i.state === "done" ? "is-done" : i.state === "action" ? "is-action" : ""}`} aria-hidden="true">
              {i.state === "done" ? "✓" : n + 1}
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontWeight: 600, fontSize: 14 }}>{i.label}</span>
              <span style={{ display: "block", fontSize: 12, color: i.state === "done" ? "var(--hy-green)" : i.state === "action" ? "var(--hy-amber)" : "var(--hy-muted)" }}>
                {i.note}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {done === items.length ? (
        <div className="hy-set-success">WhatsApp is ready. Send the welcome message to your staff from Staff.</div>
      ) : (
        <p className="hy-muted" style={{ fontSize: 12, margin: "8px 0 0" }}>When all three are done, send the welcome message to your staff.</p>
      )}
      <button type="button" className="hy-link" style={{ marginTop: 6 }} onClick={() => go("people")}>Go to Staff →</button>
    </aside>
  );
}

export default function WhatsappSettings({ go, back }) {
  const q = useLoad(() => hygieneApi.get("whatsapp"), []);
  const connected = !!q.data?.connected;
  const list = useLoad(() => (connected ? hygieneApi.get("whatsapp/templates") : Promise.resolve(undefined)), [connected]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(t);
  }, [message]);

  return (
    <>
      <PageHead
        title="WhatsApp"
        subtitle="Cleanliness Track sends your staff their checklists on WhatsApp from your own Wapzio account and WhatsApp number."
        onBack={back}
        backLabel="Settings"
      />
      <Success>{message}</Success>
      <Loaded q={q}>
        {(c) => (
          <div className="hy-set-wa">
            <div className="hy-set-wa-side">
              <Progress c={c} list={list} go={go} />
            </div>
            <div className="hy-set-wa-main">
              <AccountStep c={c} setC={q.setData} notify={setMessage} />
              <RepliesStep c={c} setC={q.setData} notify={setMessage} />
              <TemplatesStep c={c} list={list} notify={setMessage} reloadConnection={() => q.reload(true)} />
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
