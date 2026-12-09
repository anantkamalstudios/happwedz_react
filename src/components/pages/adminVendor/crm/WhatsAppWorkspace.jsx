import React, { useCallback, useEffect, useRef, useState } from "react";
import { crmApi, errorMessage } from "./crmApi";
import { TemplatePreviewBubble, TemplateSlots } from "./TemplateFiller";
import { Spinner } from "./crmUi";
import { WhatsAppIcon } from "./ClientExtras";

/**
 * What each tab last had, kept for as long as the screen is open.
 *
 * Every tab is its own component, so switching away unmounts it and
 * switching back starts from nothing: a spinner, a round trip, and the
 * content appearing again a second later. Three tabs in and it reads as
 * though the page reloads every time you touch it.
 *
 * So the last answer is kept and shown at once, and the fetch happens
 * behind it. Deliberately not persisted anywhere: it is worth exactly one
 * session, and stale WhatsApp data is worse than none.
 */
const lastSeen = {};

/**
 * WhatsApp, beyond sending a document.
 *
 * Three things Wapzio's API supports and the dashboard did not expose:
 * message templates, the contact list, and the record of what has been sent.
 *
 * There is no fourth tab for a client's replies. Wapzio publishes fifteen
 * endpoints and not one of them reads an incoming message — there is no inbox
 * call and no webhook — so an inbox cannot be shown honestly. Pretending
 * otherwise with an empty screen would be worse than its absence.
 */

const TABS = [
  { key: "chats", label: "Chats" },
  { key: "templates", label: "Templates" },
  { key: "campaigns", label: "Broadcasts" },
  { key: "contacts", label: "Contacts" },
  { key: "history", label: "Sent" },
];

const STATUS_TONE = {
  completed: "crm-badge crm-tone-green",
  // What WhatsApp reports about a message after it leaves: these were plain
  // bold text beside pills, which read as a different kind of thing.
  delivered: "crm-badge crm-tone-green",
  read: "crm-badge crm-tone-green",
  received: "crm-badge crm-tone-blue",
  lead: "crm-badge crm-tone-amber",
  customer: "crm-badge crm-tone-green",
  draft: "crm-badge crm-tone-grey",
  queued: "crm-badge crm-tone-blue",
  processing: "crm-badge crm-tone-blue",
  paused: "crm-badge crm-tone-amber",
  cancelled: "crm-badge crm-tone-grey",
  sending: "crm-badge crm-tone-blue",
  scheduled: "crm-badge crm-tone-amber",
  approved: "crm-badge crm-tone-green",
  pending: "crm-badge crm-tone-amber",
  rejected: "crm-badge crm-tone-red",
  sent: "crm-badge crm-tone-green",
  failed: "crm-badge crm-tone-red",
};

/**
 * Meta's language codes in the words a vendor uses. Only the ones the account
 * actually has; anything else keeps its code, which is better than guessing
 * at a name.
 */
/** The filters over a template list, in the order Wapzio shows them. */
const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "approved", label: "Approved" },
  { key: "pending", label: "Pending" },
  { key: "rejected", label: "Rejected" },
];

const LANGUAGE_NAMES = {
  en: "English",
  en_US: "English",
  en_GB: "English",
  hi: "Hindi",
  mr: "Marathi",
  gu: "Gujarati",
  ta: "Tamil",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  bn: "Bengali",
  pa: "Punjabi",
};

const languageName = (code) => LANGUAGE_NAMES[code] || LANGUAGE_NAMES[String(code).split("_")[0]] || code;

/** 7:48 pm — the time alone, because the day is a divider above it. */
const timeOf = (v) =>
  v ? new Date(v).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";

/** 18 Nov — the divider itself. */
const dayOf = (v) =>
  v ? new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";

/** In a narrow list column: the time today, the date before that. */
const shortWhen = (v) => {
  if (!v) return "";
  const at = new Date(v);
  const today = new Date().toDateString() === at.toDateString();
  return today ? timeOf(at) : dayOf(at);
};

const when = (v) =>
  v ? new Date(v).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

/** Meta's three categories, in the words a vendor would use. */
/**
 * The buttons a template may carry.
 *
 * Meta allows at most three, and a quotation with "Confirm" and "Call us" on
 * it is worth more than one with a link to tap.
 */
/**
 * A template as the client will see it.
 *
 * Filling in {{1}} {{2}} {{3}} from a list of numbered boxes is guesswork:
 * the numbers say nothing about what belongs in them, and the vendor only
 * finds out after it has gone to two hundred people. So the message is shown
 * as a WhatsApp bubble, and the values appear in it as they are typed.
 *
 * A slot still empty keeps its {{n}} and is marked, because a blank gap in a
 * sentence reads as finished and a marked one does not.
 */
const TemplateBubble = ({ template, values = {}, name }) => {
  if (!template) {
    return (
      <div className="crm-phone">
        <div className="crm-phone-bar">WhatsApp</div>
        <div className="crm-phone-body">
          <p className="crm-muted crm-small">Choose a template to see it here.</p>
        </div>
      </div>
    );
  }

  // The wording, with each value dropped into its place. {name} is the
  // client's own name, as it is in a broadcast.
  const parts = [];
  const body = String(template.body || "");
  if (body) {
    const re = /\{\{\s*(\d+)\s*\}\}/g;
    let last = 0;
    let match = re.exec(body);
    while (match) {
      if (match.index > last) parts.push({ text: body.slice(last, match.index) });
      const n = match[1];
      const typed = String(values[n] ?? "").replace(/\{name\}/gi, name || "their name");
      parts.push(typed.trim() ? { text: typed, filled: true } : { text: `{{${n}}}`, empty: true });
      last = match.index + match[0].length;
      match = re.exec(body);
    }
    if (last < body.length) parts.push({ text: body.slice(last) });
  }

  return (
    <div className="crm-phone">
      <div className="crm-phone-bar">
        <span className="crm-phone-avatar" />
        <span>
          <strong>Your business</strong>
          <span className="crm-phone-sub">WhatsApp Business</span>
        </span>
      </div>
      <div className="crm-phone-body">
        <div className="crm-phone-bubble">
          {template.header ? <div className="crm-phone-header">{template.header}</div> : null}

          {body ? (
            <div className="crm-phone-text">
              {parts.map((p, i) => (
                <span key={i} className={p.empty ? "crm-phone-slot" : p.filled ? "crm-phone-filled" : undefined}>
                  {p.text}
                </span>
              ))}
            </div>
          ) : (
            <div className="crm-phone-text crm-muted">
              Wapzio did not return this template&apos;s wording, so we cannot show it. The message
              still sends correctly.
            </div>
          )}

          {template.footer ? <div className="crm-phone-footer">{template.footer}</div> : null}
          <div className="crm-phone-time">now</div>
        </div>
      </div>
    </div>
  );
};

/* ─── Templates ─────────────────────────────────────────────────────────── */

const Templates = () => {
  const [templates, setTemplates] = useState(lastSeen.templates || []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Which template is being looked at, by name and language.
  const [viewing, setViewing] = useState(null);
  // Only set when the wording did not come back, and then it says what did.
  const [wordingReport, setWordingReport] = useState("");
  const [filter, setFilter] = useState("all");
  // "Show raw": one template exactly as Wapzio sent it. A diagnostic - it
  // reads, never sends or saves - for when what Wapzio's screens say and
  // what its API does disagree.
  const [raw, setRaw] = useState(null);
  const [rawCopied, setRawCopied] = useState(false);

  const showRaw = async (name) => {
    setRaw({ name, loading: true });
    setRawCopied(false);
    try {
      const result = await crmApi.whatsappTemplateRaw(name);
      setRaw({ name, text: JSON.stringify(result.raw, null, 2) });
    } catch (err) {
      setRaw({ name, error: errorMessage(err, "Could not read that template from Wapzio.") });
    }
  };

  const copyRaw = async () => {
    try {
      await navigator.clipboard.writeText(raw.text);
      setRawCopied(true);
    } catch {
      setRawCopied(false);
    }
  };

  const load = useCallback(async () => {
    // Only the first time. A refresh behind content already on screen is
    // better than replacing it with a spinner.
    setLoading(!lastSeen.templates);
    setError("");
    try {
      const list = await crmApi.whatsappTemplates();
      setTemplates(list.templates || []);
      lastSeen.templates = list.templates || [];
      setWordingReport(list.wordingReport || "");
    } catch (err) {
      setError(errorMessage(err, "Could not read your templates."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = templates.reduce(
    (acc, t) => ({ ...acc, all: templates.length, [t.status]: (acc[t.status] || 0) + 1 }),
    { all: templates.length }
  );
  const shown = filter === "all" ? templates : templates.filter((t) => t.status === filter);

  if (loading) return <Spinner />;

  return (
    <>
      {error ? <div className="crm-error">{error}</div> : null}

      {/* Templates are written and approved in Wapzio. Offering to create
          one here meant two places to look for the same thing, and the one
          that mattered — Meta's approval — was never ours to give. */}
      <div className="crm-managed">
        <span className="crm-chip">Managed in Wapzio</span>
        <span className="crm-hint">
          Templates are created and approved in Wapzio. HappyWedz shows them here and sends them.
        </span>
        <button className="crm-btn crm-btn-sm" onClick={load}>
          Refresh from Wapzio
        </button>
      </div>

      {/* Shown only when the wording is missing. "We could not get it" is
          not a useful thing to read twice; what the provider actually
          answered is. */}
      {wordingReport ? (
        <div className="crm-notice crm-notice-warn">
          The message text could not be read from Wapzio, so previews are empty. Sending is
          unaffected.
          <div className="crm-small crm-muted">{wordingReport}</div>
        </div>
      ) : null}

      {viewing ? (
        <div className="crm-viewer">
          <button
            type="button"
            className="crm-btn crm-btn-sm crm-viewer-close"
            onClick={() => setViewing(null)}
          >
            Close
          </button>
          <div className="crm-viewer-side">
            <div className="crm-card-title">{viewing.name}</div>
            <div className="crm-hint">
              {languageName(viewing.language)} · {(viewing.category || "—").toLowerCase()} ·{" "}
              {viewing.variableCount
                ? `${viewing.variableCount} ${viewing.variableCount === 1 ? "value" : "values"} to fill in`
                : "no values to fill in"}
            </div>
          </div>
          <TemplateBubble template={viewing} />
        </div>
      ) : null}

      {raw ? (
        <div className="crm-raw">
          <div className="crm-raw-head">
            <div>
              <div className="crm-card-title">Raw from Wapzio: {raw.name}</div>
              <div className="crm-hint">
                Exactly what Wapzio&apos;s API returns for this template. Read only - nothing is
                sent or changed. Keys and tokens are hidden.
              </div>
            </div>
            <div className="crm-raw-actions">
              {raw.text ? (
                <button type="button" className="crm-btn crm-btn-sm" onClick={copyRaw}>
                  {rawCopied ? "Copied" : "Copy"}
                </button>
              ) : null}
              <button type="button" className="crm-btn crm-btn-sm" onClick={() => setRaw(null)}>
                Close
              </button>
            </div>
          </div>
          {raw.loading ? <Spinner /> : null}
          {raw.error ? <div className="crm-error">{raw.error}</div> : null}
          {raw.text ? <pre className="crm-raw-pre">{raw.text}</pre> : null}
        </div>
      ) : null}

      {templates.length > 6 ? (
        <div className="crm-tabs">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              className={`crm-tab ${filter === f.key ? "is-active" : ""}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label} ({counts[f.key] || 0})
            </button>
          ))}
        </div>
      ) : null}

      {!templates.length ? (
        <p className="crm-muted">No templates on this account yet.</p>
      ) : !shown.length ? (
        <p className="crm-muted">Nothing {filter === "all" ? "here" : `is ${filter}`} right now.</p>
      ) : (
        <div className="crm-tpl-grid">
          {shown.map((t) => (
            <div
              className={`crm-tpl-card ${
                viewing && viewing.name === t.name && viewing.language === t.language ? "is-open" : ""
              }`}
              key={`${t.name}-${t.language}-${t.status}`}
            >
              <div className="crm-tpl-head">
                <span className="crm-tpl-name" title={t.name}>
                  {t.name}
                </span>
                <span className={STATUS_TONE[t.status] || "crm-badge"}>{t.status}</span>
              </div>

              {/* The wording. Wapzio's list returns none, so it is here for
                  templates submitted from HappyWedz and for any a vendor has
                  copied across from Wapzio's own page. */}
              {t.body ? (
                <p className="crm-tpl-body">{t.body}</p>
              ) : (
                <p className="crm-tpl-body is-missing">
                  Wapzio did not return this one&apos;s wording.
                </p>
              )}

              {t.status === "pending" ? (
                <div className="crm-tpl-note">
                  Waiting on Meta
                  {t.submittedBy ? ` · submitted by ${t.submittedBy}` : ""}
                </div>
              ) : null}

              <div className="crm-tpl-foot">
                <span className="crm-chip">{(t.category || "—").toLowerCase()}</span>
                <span className="crm-tpl-lang">{languageName(t.language) || "—"}</span>
                <button
                  type="button"
                  className="crm-link"
                  onClick={() => setViewing(t)}
                  disabled={!t.body}
                  title={t.body ? "See it as the client will" : "We do not have this one's wording"}
                >
                  View
                </button>
                <button
                  type="button"
                  className="crm-link crm-link-quiet"
                  onClick={() => showRaw(t.name)}
                  title="What Wapzio's API says about this template, unedited"
                >
                  Show raw
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

/* ─── Broadcasts ────────────────────────────────────────────────────────── */

/**
 * One approved template to many clients at once.
 *
 * Two things the screen has to be honest about. Variables are set once for
 * the whole campaign, so a template with a name in it would greet everybody
 * by the same name — the form says so beside the fields. And a broadcast
 * cannot be recalled, so the number of people it will reach is shown before
 * the button, not after.
 */
const Campaigns = () => {
  const [campaigns, setCampaigns] = useState(lastSeen.campaigns || []);
  const [templates, setTemplates] = useState([]);
  const [audience, setAudience] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [composing, setComposing] = useState(false);
  // Something is still going out, so the numbers need to keep moving.
  const working = campaigns.some((c) => ["queued", "sending"].includes(c.status));

  const [form, setForm] = useState({ name: "", templateName: "", audience: "all", scheduledAt: "" });
  const [variables, setVariables] = useState({});
  // Which blank has the cursor, so the preview can point at it.
  const [activeSlot, setActiveSlot] = useState(null);
  const [sending, setSending] = useState(false);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  const load = useCallback(async () => {
    setLoading(!lastSeen.campaigns);
    setError("");
    try {
      const [list, temps] = await Promise.all([
        crmApi.whatsappCampaigns().catch(() => ({ campaigns: [] })),
        crmApi.whatsappTemplates(),
      ]);
      setCampaigns(list.campaigns || []);
      lastSeen.campaigns = list.campaigns || [];
      // Only an approved template can be broadcast, so the rest are not
      // offered — choosing one that cannot send is a wasted journey.
      setTemplates((temps.templates || []).filter((t) => t.status === "approved"));
    } catch (err) {
      setError(errorMessage(err, "Could not load your campaigns."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * While something is going out, keep the counts moving.
   *
   * A broadcast is sent one message at a time, so "3 of 180" is a number that
   * changes while a vendor watches it. Refreshing quietly, without the
   * spinner, so the table does not blink every few seconds.
   */
  useEffect(() => {
    if (!working) return undefined;
    const timer = setInterval(() => {
      crmApi
        .whatsappCampaigns()
        .then((r) => setCampaigns(r.campaigns || []))
        .catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [working]);

  // Recount every time the audience changes, so the number beside the button
  // is always the number that will actually be messaged.
  useEffect(() => {
    let cancelled = false;
    crmApi
      .whatsappAudience({ audience: form.audience })
      .then((r) => !cancelled && setAudience(r))
      .catch(() => !cancelled && setAudience(null));
    return () => {
      cancelled = true;
    };
  }, [form.audience]);

  const chosen = templates.find((t) => t.name === form.templateName);
  const chosenLanguages = form.templateName
    ? [
        ...new Set(
          templates.filter((t) => t.name === form.templateName).map((t) => t.language).filter(Boolean)
        ),
      ]
    : [];
  const reach = audience?.reachable ?? 0;

  const problem = (() => {
    if (!form.name.trim()) return "Give this campaign a name";
    if (!form.templateName) return "Choose a template";
    if (!reach) {
      return audience?.total
        ? "Nobody here has a number WhatsApp can reach"
        : "Nobody in this group yet";
    }
    if (audience?.max && reach > audience.max) {
      return `Too many at once — ${audience.max} is the limit`;
    }
    if (form.scheduledAt) {
      const at = new Date(form.scheduledAt);
      if (Number.isNaN(at.getTime())) return "That is not a valid date and time";
      // Matches the server's rule, so the refusal arrives while the vendor is
      // still looking at the field rather than after a round trip.
      if (at.getTime() < Date.now() + 60 * 1000) return "Pick a time at least a minute from now";
    }
    const needed = chosen?.variableCount || 0;
    const missing = Array.from({ length: needed }, (_, i) => String(i + 1)).find(
      (n) => !(variables[n] || "").trim()
    );
    if (missing) return `Fill in {{${missing}}}`;
    return "";
  })();

  const send = async (e) => {
    e.preventDefault();
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError("");
    try {
      const result = await crmApi.startWhatsappCampaign({
        ...form,
        // toISOString carries the timezone; the raw field value does not.
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
        variables,
      });
      setNotice(result.message);
      setComposing(false);
      setForm({ name: "", templateName: "", audience: "all", scheduledAt: "" });
      setVariables({});
      load();
    } catch (err) {
      setError(errorMessage(err, "Could not start this campaign."));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <>
      {error ? <div className="crm-error">{error}</div> : null}
      {notice ? <div className="crm-notice crm-notice-info">{notice}</div> : null}

      {composing ? (
        <div className="crm-compose">
        <form className="crm-card crm-card-pad" onSubmit={send}>
          <div className="crm-card-title">New broadcast</div>
          <div className="crm-hint">
            Goes to many clients at once and cannot be recalled. Only approved templates can
            be used.
          </div>

          <div className="crm-grid-2">
            <div className="crm-field">
              <label className="crm-label">Campaign name</label>
              <input
                className="crm-input"
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="Diwali offer"
                required
              />
              <div className="crm-hint">Only you see this.</div>
            </div>

            <div className="crm-field">
              <label className="crm-label">Template</label>
              <select
                className="crm-input"
                value={form.templateName}
                onChange={(e) => set({ templateName: e.target.value })}
              >
                <option value="">Choose a template</option>
                {/* One entry per name: Wapzio's campaign API takes a template
                    name and no language, so listing the same name twice gave
                    two options that could not be told apart and snapped back
                    to the first. */}
                {[...new Map(templates.map((t) => [t.name, t])).values()].map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="crm-hint">
                {chosenLanguages.length > 1
                  ? `This one is approved in ${chosenLanguages.map(languageName).join(" and ")}. A broadcast is sent by name only, so Wapzio picks which goes out.`
                  : templates.length
                    ? "Only approved templates are listed."
                    : "You have no approved templates yet."}
              </div>
            </div>
          </div>

          <div className="crm-grid-2">
            <div className="crm-field">
              <label className="crm-label">Send to</label>
              <select
                className="crm-input"
                value={form.audience}
                onChange={(e) => set({ audience: e.target.value })}
              >
                {(audience?.options || []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <div className="crm-hint">
                {!audience
                  ? "Counting…"
                  : audience.total === 0
                    ? "Nobody in this group yet"
                    : `${reach} of ${audience.total} in this group will be messaged` +
                      (audience.unreachable?.length
                        ? ` · ${audience.unreachable.length} have no usable number`
                        : "") +
                      // Left out on purpose, and said so: a vendor who sees
                      // a smaller number than they expected should know why.
                      (audience.optedOut?.length
                        ? ` · ${audience.optedOut.length} asked not to be messaged`
                        : "")}
              </div>
            </div>

            <div className="crm-field">
              <label className="crm-label">Send later (optional)</label>
              <input
                className="crm-input"
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => set({ scheduledAt: e.target.value })}
              />
              <div className="crm-hint">Leave empty to send now.</div>
            </div>
          </div>

          {chosen ? (
            <div className="crm-card crm-card-pad">
              <div className="crm-section-label">Values for this campaign</div>
              <div className="crm-hint">
                Write <strong>{"{name}"}</strong> and each client sees their own name. Anything
                else is the same for everyone, so keep other personal details out of a broadcast.
              </div>

              {!chosen.body ? (
                <div className="crm-hint">
                  Wapzio did not return this template&apos;s wording, so we cannot show how many
                  values it takes. Fill in the ones it uses and leave the rest blank.
                </div>
              ) : null}

              <div className="crm-grid-2">
                <TemplateSlots
                  body={chosen.body || null}
                  count={chosen.variableCount || 3}
                  examples={chosen.examples}
                  values={variables}
                  onFocusSlot={setActiveSlot}
                  onChange={(n, value) => setVariables((v) => ({ ...v, [n]: value }))}
                />
              </div>

              {/* One campaign, one set of values: this is the message every
                  recipient gets, not a sample of one of them. {name} is the
                  only thing that differs, and the hint above says so. */}
              {chosen.body ? (
                <TemplatePreviewBubble
                  body={chosen.body}
                  values={variables}
                  examples={chosen.examples}
                  activeSlot={activeSlot}
                />
              ) : null}
            </div>
          ) : null}

          {audience?.unreachable?.length ? (
            <div className="crm-notice crm-notice-warn">
              {audience.unreachable.length} will be skipped for want of a usable number:{" "}
              {audience.unreachable.slice(0, 5).map((c) => c.name).join(", ")}
              {audience.unreachable.length > 5 ? " and others" : ""}.
            </div>
          ) : null}

          {problem && form.name ? <p className="crm-hint">{problem}</p> : null}

          <div className="crm-actions">
            <button type="button" className="crm-btn" onClick={() => setComposing(false)} disabled={sending}>
              Cancel
            </button>
            <button
              type="submit"
              className="crm-btn crm-btn-primary"
              disabled={sending || Boolean(problem)}
              title={problem || ""}
            >
              {sending
                ? "Starting…"
                : form.scheduledAt
                  ? `Schedule for ${reach}`
                  : `Send to ${reach} now`}
            </button>
          </div>
          {problem ? <div className="crm-hint crm-form-problem">{problem}</div> : null}
        </form>

        {/* What the client will actually receive, filling in as the values
            are typed. Numbered boxes alone say nothing about what belongs
            in them, and a vendor finds that out after it has gone to two
            hundred people. */}
        <div className="crm-compose-side">
          <TemplateBubble template={chosen} values={variables} />
          {chosen?.body ? (
            <div className="crm-hint">
              {audience?.sample || "Each client"} sees their own name wherever you write{" "}
              <strong>{"{name}"}</strong>.
            </div>
          ) : null}
        </div>
        </div>
      ) : (
        <div className="crm-actions">
          <button className="crm-btn crm-btn-primary" onClick={() => setComposing(true)}>
            New broadcast
          </button>
        </div>
      )}

      {!campaigns.length ? (
        <p className="crm-muted">No broadcasts yet.</p>
      ) : (
        <div className="crm-table-wrap"><table className="crm-table">
          <thead>
            <tr>
              <th className="crm-col-wide">Name</th>
              <th className="crm-col-status">Status</th>
              <th className="crm-col-count">Recipients</th>
              <th className="crm-col-when">When</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id || c.name}>
                <td className="crm-strong">
                  {c.name || "—"}
                  {c.source === "wapzio" ? <span className="crm-chip crm-chip-sm">Wapzio</span> : null}
                </td>
                <td>
                  <span className={STATUS_TONE[c.status] || "crm-badge"}>{c.status}</span>
                  {c.error ? <div className="crm-muted crm-small">{c.error}</div> : null}
                </td>
                <td>
                  {c.source === "happywedz" ? (
                    <>
                      {c.sent}
                      {c.recipients ? ` of ${c.recipients}` : ""}
                      {c.failed ? <div className="crm-muted crm-small">{c.failed} failed</div> : null}
                    </>
                  ) : (
                    // Wapzio reports no count for its own campaigns. "—"
                    // reads as missing data; "not reported" is the fact.
                    c.recipients ?? <span className="crm-muted">not reported</span>
                  )}
                </td>
                <td>{when(c.scheduledAt || c.sentAt || c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
};

/* ─── Chats ─────────────────────────────────────────────────────────────── */

/**
 * What clients have said, beside what was sent them.
 *
 * Until the webhook existed this screen could not: a client's reply went to
 * Wapzio and nowhere else, so HappyWedz only ever had its own half of a
 * conversation. The list is every thread newest first; opening one marks
 * what is in it as read.
 *
 * The 24-hour window is shown as a fact rather than left to be discovered.
 * WhatsApp refuses free text to a client who has not written for a day, and
 * finding that out by having a message bounce is a poor way to learn it.
 */
const windowLine = (w) => {
  if (!w) return null;
  if (!w.closesAt) return "They have never written to you, so only a template can be sent.";
  if (!w.open) return "More than 24 hours since they wrote, so only a template can be sent.";

  // The window closes 24 hours after they wrote, which is nearly always
  // tomorrow — and "until 10:11 am" on its own reads as "until now".
  const closes = new Date(w.closesAt);
  const time = closes.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const tomorrow = closes.toDateString() !== new Date().toDateString();
  return `You can write freely until ${time}${tomorrow ? " tomorrow" : ""}.`;
};

/** A tick for each thing WhatsApp tells us about a message we sent. */
const TICK = {
  queued: "· sending",
  sent: "✓ sent",
  delivered: "✓✓ delivered",
  read: "✓✓ read",
  failed: "✕ failed",
};

/**
 * Writing back, from the conversation rather than from the client's page.
 *
 * What WhatsApp allows is not a preference: outside the 24-hour window only an
 * approved template may be sent, so that is all this offers and it says why,
 * rather than letting a message be typed and then refused.
 *
 * INSIDE the window both are allowed, and this used to offer only free text.
 * That had it backwards - the moment a client wrote "Hi", every template
 * became unreachable for 24 hours, which is exactly when a vendor wants to
 * send quotation_ready. So inside the window there is a toggle, free text
 * first because it is the common case.
 */
// WhatsApp's own limits on quick-reply buttons. The server checks them too;
// these are here so the form can say so while the vendor is typing.
const MAX_BUTTONS = 3;
const MAX_BUTTON_TITLE = 20;
const titleLength = (value) => [...String(value || "")].length;

/**
 * Up to three tap-to-answer buttons under a message - "Confirm", "Change
 * date", "Call me". The client taps instead of typing, and the tap comes back
 * into this thread as their reply.
 */
const ReplyButtonsEditor = ({ buttons, onChange }) => {
  const set = (i, value) => onChange(buttons.map((b, j) => (j === i ? value : b)));
  const remove = (i) => onChange(buttons.filter((_, j) => j !== i));

  return (
    <div className="crm-reply-btns">
      <div className="crm-hint">
        The client taps one instead of typing, and their choice arrives here as a reply. Up to{" "}
        {MAX_BUTTONS}, {MAX_BUTTON_TITLE} characters each.
      </div>
      {buttons.map((b, i) => {
        const length = titleLength(b);
        return (
          <div className="crm-reply-btn-row" key={i}>
            <input
              className={`crm-input${length > MAX_BUTTON_TITLE ? " is-invalid" : ""}`}
              value={b}
              autoFocus={i === buttons.length - 1 && !b}
              onChange={(e) => set(i, e.target.value)}
              aria-label={`Button ${i + 1}`}
            />
            <span className={`crm-reply-btn-count${length > MAX_BUTTON_TITLE ? " is-over" : ""}`}>
              {length}/{MAX_BUTTON_TITLE}
            </span>
            <button type="button" className="crm-link" onClick={() => remove(i)}>
              Remove
            </button>
          </div>
        );
      })}
      {buttons.length < MAX_BUTTONS ? (
        <button type="button" className="crm-link" onClick={() => onChange([...buttons, ""])}>
          + Add a button
        </button>
      ) : null}
    </div>
  );
};

/** What is wrong with the buttons as typed, or null. Mirrors the server. */
const buttonProblem = (buttons) => {
  const titles = buttons.map((b) => String(b || "").trim()).filter(Boolean);
  const long = titles.find((t) => titleLength(t) > MAX_BUTTON_TITLE);
  if (long) return `"${long}" is too long for a button - ${MAX_BUTTON_TITLE} characters at most.`;
  const seen = new Set();
  for (const t of titles) {
    if (seen.has(t.toLowerCase())) return `Two buttons both say "${t}".`;
    seen.add(t.toLowerCase());
  }
  return null;
};

const Composer = ({ thread, templates, onSent }) => {
  const [text, setText] = useState("");
  // Reply buttons under a written message. Empty means a plain message.
  const [buttons, setButtons] = useState([]);
  const [templateName, setTemplateName] = useState("");
  const [values, setValues] = useState({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // Only meaningful while the window is open; outside it the template form is
  // the only thing on offer and this is ignored.
  const [wantsTemplate, setWantsTemplate] = useState(false);
  // A template approved with an image or document at the top must be sent
  // with that file, and WhatsApp fetches it itself, so it is a link rather
  // than an upload.
  const [headerUrl, setHeaderUrl] = useState("");
  // Which blank the cursor is in, so the preview can point at it.
  const [activeSlot, setActiveSlot] = useState(null);

  const chosen = templates.find((t) => t.name === templateName);
  const canWrite = Boolean(thread.window?.open);
  const showTemplate = !canWrite || wantsTemplate;
  const replyable = thread.key?.startsWith("p-");

  const send = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      if (!showTemplate) {
        if (!text.trim()) return;
        const titles = buttons.map((b) => b.trim()).filter(Boolean);
        await crmApi.whatsappConversationReply(thread.key, {
          text: text.trim(),
          ...(titles.length ? { buttons: titles } : {}),
        });
        setText("");
        setButtons([]);
      } else {
        if (!templateName) return;
        await crmApi.whatsappConversationTemplate(thread.key, {
          templateName,
          variables: values,
          ...(chosen?.headerTakesMedia ? { headerMediaUrl: headerUrl.trim() } : {}),
        });
        setTemplateName("");
        setValues({});
        setHeaderUrl("");
      }
      onSent();
    } catch (err) {
      setError(errorMessage(err, "Could not send that."));
    } finally {
      setSending(false);
    }
  };

  if (!replyable) {
    return (
      <div className="crm-inbox-foot">
        <div className="crm-hint">
          This conversation has no phone number we can reply to — Wapzio sent an id rather than a
          number.
        </div>
      </div>
    );
  }

  return (
    <form className="crm-inbox-foot crm-inbox-compose" onSubmit={send}>
      {error ? <div className="crm-error">{error}</div> : null}

      {canWrite ? (
        // Only inside the window is there a choice to offer. Outside it the
        // template form stands alone and a toggle would be a lie.
        <div className="crm-inbox-modes">
          <button
            type="button"
            className={`crm-btn crm-btn-sm${showTemplate ? "" : " crm-btn-primary"}`}
            onClick={() => {
              setWantsTemplate(false);
              setError("");
            }}
          >
            Write a message
          </button>
          <button
            type="button"
            className={`crm-btn crm-btn-sm${showTemplate ? " crm-btn-primary" : ""}`}
            onClick={() => {
              setWantsTemplate(true);
              setError("");
            }}
          >
            Send a template
          </button>
        </div>
      ) : null}

      {!showTemplate ? (
        <>
          <textarea
            className="crm-input"
            rows={2}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError("");
            }}
            placeholder={`Write to ${thread.name || thread.number}…`}
          />
          {buttons.length ? (
            <ReplyButtonsEditor buttons={buttons} onChange={setButtons} />
          ) : (
            <button type="button" className="crm-link crm-reply-btns-add" onClick={() => setButtons([""])}>
              + Add reply buttons
            </button>
          )}
          {buttonProblem(buttons) ? <div className="crm-error">{buttonProblem(buttons)}</div> : null}
          <div className="crm-inbox-send">
            <span className="crm-hint">{windowLine(thread.window)}</span>
            <button
              className="crm-btn crm-btn-primary"
              type="submit"
              disabled={sending || !text.trim() || Boolean(buttonProblem(buttons))}
            >
              <WhatsAppIcon /> {sending ? "Sending…" : "Send"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="crm-hint">{windowLine(thread.window)}</div>
          <select
            className="crm-input"
            value={templateName}
            onChange={(e) => {
              setTemplateName(e.target.value);
              setValues({});
              // The previous template's file is meaningless on this one.
              setHeaderUrl("");
              if (error) setError("");
            }}
          >
            <option value="">Choose an approved template</option>
            {[...new Map(templates.map((t) => [t.name, t])).values()].map((t) => (
              <option key={t.name} value={t.name}>
                {t.name}
              </option>
            ))}
          </select>

          {chosen?.headerTakesMedia ? (
            <div className="crm-field">
              <label className="crm-label">
                {chosen.headerFormat === "DOCUMENT"
                  ? "Document to put at the top"
                  : chosen.headerFormat === "VIDEO"
                    ? "Video to put at the top"
                    : "Image to put at the top"}
              </label>
              <input
                className="crm-input"
                value={headerUrl}
                onChange={(e) => {
                  setHeaderUrl(e.target.value);
                  if (error) setError("");
                }}
                placeholder="https://…"
              />
              <div className="crm-hint">
                This template was approved with {chosen.headerFormat === "DOCUMENT" ? "a file" : "a picture"} at
                the top, so it cannot be sent without one. WhatsApp fetches it itself, so the link has to be one
                anyone can open.
              </div>
            </div>
          ) : null}

          <TemplateSlots
            body={chosen?.body || null}
            count={chosen?.variableCount || (templateName ? 3 : 0)}
            examples={chosen?.examples}
            values={values}
            onFocusSlot={setActiveSlot}
            onChange={(n, value) => setValues((v) => ({ ...v, [n]: value }))}
          />

          {chosen?.body ? (
            <TemplatePreviewBubble
              body={chosen.body}
              values={values}
              examples={chosen.examples}
              activeSlot={activeSlot}
            />
          ) : null}

          {templateName && !chosen?.body ? (
            <div className="crm-hint">
              Wapzio did not return this template&apos;s wording, so we cannot show how many values
              it takes. Fill in the ones it uses and leave the rest blank.
            </div>
          ) : null}

          <div className="crm-inbox-send">
            <span className="crm-hint">
              {thread.clientId ? "" : "This number is not one of your clients yet."}
            </span>
            <button
              className="crm-btn crm-btn-primary"
              type="submit"
              disabled={sending || !templateName || (chosen?.headerTakesMedia && !headerUrl.trim())}
            >
              <WhatsAppIcon /> {sending ? "Sending…" : "Send template"}
            </button>
          </div>
        </>
      )}
    </form>
  );
};

const Chats = () => {
  const [threads, setThreads] = useState(lastSeen.threads || []);
  const [openKey, setOpenKey] = useState(null);
  const [thread, setThread] = useState(null);
  const [loading, setLoading] = useState(!lastSeen.threads);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  // For the composer: outside the 24-hour window a template is the only way
  // to write, so the list is needed here rather than on another screen.
  const [templates, setTemplates] = useState([]);

  const load = useCallback(async (quiet = false) => {
    try {
      const data = await crmApi.whatsappConversations();
      setThreads(data.conversations || []);
      lastSeen.threads = data.conversations || [];
      if (!quiet) {
        const temps = await crmApi.whatsappTemplates().catch(() => ({ templates: [] }));
        setTemplates((temps.templates || []).filter((t) => t.status === "approved"));
      }
    } catch (err) {
      if (!quiet) setError(errorMessage(err, "Could not read your conversations."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Messages arrive by webhook, not by anything done on this screen, so the
  // list has to look for itself. Quietly: a failed poll must not throw an
  // error across a conversation the vendor is reading.
  //
  // Was 20 seconds, which tested as broken: a vendor watching for a reply they
  // know is coming reaches for the browser refresh well before 20 seconds are
  // up, and then believes the screen does not update at all. 8 is inside the
  // time it takes to notice, and this is one small query.
  useEffect(() => {
    const timer = setInterval(() => load(true), 8000);
    return () => clearInterval(timer);
  }, [load]);

  // The newest message, not the oldest. A chat that opens at the top of a
  // year-old conversation makes the vendor scroll to find out what was just
  // said.
  const chatRef = useRef(null);
  useEffect(() => {
    const box = chatRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [thread]);

  const open = useCallback(
    async (key) => {
      setOpenKey(key);
      setThread(null);
      try {
        const data = await crmApi.whatsappConversation(key);
        setThread(data.conversation);
        // Only what was in it when it was opened. Anything arriving while it
        // is open stays unread until it has actually been looked at.
        await crmApi.whatsappConversationSeen(key).catch(() => {});
        load(true);
      } catch (err) {
        setError(errorMessage(err, "Could not open this conversation."));
      }
    },
    [load]
  );

  // Keep the open conversation moving too, or a reply arriving mid-read
  // would not show until it was closed and opened again. Faster than the list:
  // this is the thread being watched, and it is where a delay is felt.
  useEffect(() => {
    if (!openKey) return undefined;
    const timer = setInterval(() => {
      crmApi
        .whatsappConversation(openKey)
        .then((d) => setThread(d.conversation))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [openKey]);

  // The first conversation opens itself, so the screen is never an empty
  // panel beside a list.
  useEffect(() => {
    if (!openKey && threads.length) open(threads[0].key);
  }, [threads, openKey, open]);

  if (loading) return <Spinner />;

  const term = search.trim().toLowerCase();
  const shown = threads.filter((t) => {
    if (unreadOnly && !t.unread) return false;
    if (!term) return true;
    return `${t.name || ""} ${t.number || ""}`.toLowerCase().includes(term);
  });
  const unreadTotal = threads.reduce((n, t) => n + t.unread, 0);

  if (!threads.length) {
    return (
      <>
        {error ? <div className="crm-error">{error}</div> : null}
        <p className="crm-muted">
          No conversations yet. They appear here as soon as a client writes to your WhatsApp
          number. If you have been getting replies in Wapzio and nothing shows here, check
          Settings → Integrations, under Replies and delivery reports.
        </p>
      </>
    );
  }

  return (
    <>
      {error ? <div className="crm-error">{error}</div> : null}

      <div className="crm-inbox">
        <div className="crm-inbox-list">
          <input
            className="crm-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or number"
          />
          <div className="crm-tabs crm-tabs-sm">
            <button
              className={`crm-tab ${!unreadOnly ? "is-active" : ""}`}
              onClick={() => setUnreadOnly(false)}
            >
              All
            </button>
            <button
              className={`crm-tab ${unreadOnly ? "is-active" : ""}`}
              onClick={() => setUnreadOnly(true)}
            >
              Unread {unreadTotal ? `(${unreadTotal})` : ""}
            </button>
          </div>

          {!shown.length ? (
            <p className="crm-muted crm-small">Nothing matches.</p>
          ) : (
            shown.map((t) => (
              <button
                key={t.key}
                className={`crm-inbox-row ${openKey === t.key ? "is-open" : ""}`}
                onClick={() => open(t.key)}
              >
                <span className="crm-inbox-avatar">
                  {(t.name || t.number || "?").trim().charAt(0).toUpperCase()}
                </span>
                <span className="crm-inbox-who">
                  <span className="crm-inbox-name">{t.name || t.number}</span>
                  <span className="crm-inbox-last">
                    {t.lastDirection === "out" ? "You: " : ""}
                    {t.lastMessage}
                  </span>
                </span>
                <span className="crm-inbox-meta">
                  <span className="crm-inbox-when">{shortWhen(t.lastAt)}</span>
                  {t.unread ? <span className="crm-inbox-unread">{t.unread}</span> : null}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="crm-inbox-thread">
          {!thread ? (
            <Spinner />
          ) : (
            <>
              <div className="crm-inbox-head">
                <span className="crm-inbox-avatar">
                  {(thread.name || thread.number || "?").trim().charAt(0).toUpperCase()}
                </span>
                <span>
                  <span className="crm-inbox-name">{thread.name || thread.number}</span>
                  <span className="crm-inbox-last">{thread.number}</span>
                </span>
                {!thread.clientId ? <span className="crm-chip">not a client yet</span> : null}
              </div>

              <div className="crm-chat" ref={chatRef}>
                {!thread.messages.length ? (
                  <p className="crm-muted">Nothing here yet.</p>
                ) : (
                  thread.messages.map((m, i) => (
                    <React.Fragment key={m.id}>
                      {dayOf(m.at) !== dayOf(thread.messages[i - 1]?.at) ? (
                        <div className="crm-chat-day">{dayOf(m.at)}</div>
                      ) : null}
                      <div className={`crm-bubble ${m.direction === "in" ? "is-them" : "is-us"}`}>
                        {m.direction === "in" && m.kind === "interactive" ? (
                          <div className="crm-bubble-tapped">Tapped a button</div>
                        ) : null}
                        {m.body ? <div className="crm-bubble-text">{m.body}</div> : null}
                        {/* The buttons sent with it, as the client saw them. */}
                        {m.buttons?.length ? (
                          <div className="crm-bubble-btns">
                            {m.buttons.map((b) => (
                              <span className="crm-bubble-btn" key={b.id || b.title}>
                                {b.title}
                              </span>
                            ))}
                          </div>
                        ) : null}
                        {m.mediaUrl ? (
                          <a className="crm-bubble-file" href={m.mediaUrl} target="_blank" rel="noreferrer">
                            📎 {m.mediaType || "Attachment"}
                          </a>
                        ) : null}
                        {!m.body && !m.mediaUrl ? (
                          <div className="crm-bubble-text crm-muted">
                            {m.template ? `Template: ${m.template}` : m.kind}
                          </div>
                        ) : null}
                        <div className="crm-bubble-foot">
                          {timeOf(m.at)}
                          {m.direction === "out" ? ` ${TICK[m.status] || m.status}` : ""}
                          {m.direction === "out" && m.actorName ? ` · ${m.actorName}` : ""}
                        </div>

                      </div>
                    </React.Fragment>
                  ))
                )}
              </div>

              {/* Once, where it is acted on. The same sentence under every
                  failed message read as several different problems. */}
              {thread.messages.some((m) => m.status === "failed") ? (
                <div className="crm-chat-problem">
                  {thread.messages.filter((m) => m.error).slice(-1)[0]?.error ||
                    "Some of these did not send."}
                </div>
              ) : null}

              <Composer
                thread={thread}
                templates={templates}
                onSent={() => {
                  open(openKey);
                  load(true);
                }}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
};

/* ─── Contacts ──────────────────────────────────────────────────────────── */

const Contacts = () => {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    crmApi
      .whatsappContacts({ page, limit: 25, search: debounced })
      .then((r) => {
        if (cancelled) return;
        setRows(r.contacts || []);
        setPagination(r.pagination || null);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Could not read your contacts."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, debounced]);

  return (
    <>
      <div className="crm-hint">
        These are the contacts held in your WhatsApp account. Anyone you message is added
        automatically.
      </div>

      <input
        className="crm-input crm-search"
        placeholder="Search by name or number"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {error ? <div className="crm-error">{error}</div> : null}

      {loading ? (
        <Spinner />
      ) : !rows.length ? (
        <p className="crm-muted">No contacts found.</p>
      ) : (
        <>
          <div className="crm-table-wrap"><table className="crm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Number</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.phone}>
                  {/* The name is the thing being looked for, so it is the
                      one in bold. The number was, which had every row
                      shouting its least memorable part. */}
                  <td className="crm-strong">
                    {c.name || <span className="crm-muted">Not named</span>}
                  </td>
                  <td>{c.phone}</td>
                  <td>
                    {c.status ? (
                      <span className={STATUS_TONE[c.status] || "crm-badge crm-tone-grey"}>{c.status}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>

          {pagination && pagination.pages > 1 ? (
            <div className="crm-pager">
              <span className="crm-muted crm-small">
                Page {pagination.page} of {pagination.pages} · {pagination.total} contacts
              </span>
              <span className="crm-actions">
                <button className="crm-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <button
                  className="crm-btn"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </span>
            </div>
          ) : null}
        </>
      )}
    </>
  );
};

/* ─── History ───────────────────────────────────────────────────────────── */

const KIND_LABEL = {
  quotation: "Quotation",
  invoice: "Invoice",
  receipt: "Receipt",
  reply: "Message",
};

const History = () => {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    crmApi
      .whatsappHistory({ page, limit: 25, ...(status ? { status } : {}) })
      .then((r) => {
        if (cancelled) return;
        setRows(r.messages || []);
        setMeta(r);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Could not read your WhatsApp history."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, status]);

  return (
    <>
      <div className="crm-hint">
        Messages you sent to one client at a time. Broadcasts are not listed
        here — they are campaigns, and they live on the Broadcasts tab. Replies from clients
        are not shown either: WhatsApp messages sent to you do not reach us.
      </div>

      <div className="crm-tabs">
        {["", "sent", "failed"].map((s) => (
          <button
            key={s || "all"}
            className={`crm-tab ${status === s ? "is-active" : ""}`}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
          >
            {s === "" ? "All" : s === "sent" ? "Delivered to WhatsApp" : "Failed"}
          </button>
        ))}
      </div>

      {error ? <div className="crm-error">{error}</div> : null}

      {loading ? (
        <Spinner />
      ) : !rows.length ? (
        <p className="crm-muted">
          {status === "failed"
            ? "Nothing has failed."
            : status === "sent"
              ? "Nothing delivered yet."
              : "Nothing sent yet."}
        </p>
      ) : (
        <>
          <div className="crm-table-wrap"><table className="crm-table">
            <thead>
              <tr>
                <th>When</th>
                <th>What</th>
                <th>To</th>
                <th>Sent by</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>{when(m.at)}</td>
                  <td>
                    {KIND_LABEL[m.kind] || m.kind}
                    {m.template ? <div className="crm-muted crm-small">{m.template}</div> : null}
                  </td>
                  {/* The same two lines in every row: who, then the
                      number under it. Half the rows were a bold number and
                      half a plain name, which read as two kinds of row. */}
                  <td>
                    <div className="crm-strong">{m.client || "Not a client yet"}</div>
                    <div className="crm-muted crm-small">{m.to}</div>
                  </td>
                  <td>{m.sentBy || "—"}</td>
                  <td>
                    <span className={STATUS_TONE[m.status] || "crm-badge"}>{m.status}</span>
                    {m.error ? <div className="crm-muted crm-small">{m.error}</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>

          {meta && meta.totalPages > 1 ? (
            <div className="crm-pager">
              <span className="crm-muted crm-small">
                Page {meta.page} of {meta.totalPages} · {meta.total} messages
              </span>
              <span className="crm-actions">
                <button className="crm-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <button
                  className="crm-btn"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </span>
            </div>
          ) : null}
        </>
      )}
    </>
  );
};

/* ─── The shell ─────────────────────────────────────────────────────────── */

const WhatsAppWorkspace = ({ onBack }) => {
  const [tab, setTab] = useState("templates");

  return (
    <div className="crm-card crm-card-pad">
      <div className="crm-head">
        <h3 className="crm-title">WhatsApp</h3>
        {onBack ? (
          <button className="crm-btn" onClick={onBack}>
            Back
          </button>
        ) : null}
      </div>

      <div className="crm-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`crm-tab ${tab === t.key ? "is-active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "chats" ? (
        <Chats />
      ) : tab === "templates" ? (
        <Templates />
      ) : tab === "campaigns" ? (
        <Campaigns />
      ) : tab === "contacts" ? (
        <Contacts />
      ) : (
        <History />
      )}
    </div>
  );
};

export default WhatsAppWorkspace;
