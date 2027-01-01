import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { Link } from "react-router-dom";
import { crmApi, errorMessage } from "./crmApi";
import { ButtonLinkField, TemplatePreviewBubble, TemplateSlots, UnfilledNote } from "./TemplateFiller";
import { unfilledBlanks, unfilledMessage } from "./crmFormat";
import { WaText } from "./WaText";
import { plainWhatsApp } from "./waFormat";
import ContactAvatar from "./ContactAvatar";
import SalespersonTab from "./SalespersonTab";
import useFillHeight from "../shared/useFillHeight";
import { KIND_LABELS, UNKNOWN, isPlaceholder, mediaKind, templateLabel } from "./messagePreview";
import { contactLabel, formatPhone } from "./phoneFormat";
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

/* Templates a vendor has hidden (e.g. ones from other businesses on a shared
   Wapzio account). Kept in this browser; hiding never touches Wapzio. */
const HIDDEN_KEY = "hw-wa-hidden-templates";
const templateKey = (t) => `${t.name}|${t.language}`;
const readHidden = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"));
  } catch {
    return new Set();
  }
};
const writeHidden = (set) => {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set]));
  } catch {
    /* private mode: hiding just will not persist */
  }
};
const visibleOnly = (list) => {
  const hidden = readHidden();
  return list.filter((t) => !hidden.has(templateKey(t)));
};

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
  { key: "salesperson", label: "Salesperson" },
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
// `plain`: filled values read as ordinary text, the way the client sees them.
const TemplateBubble = ({ template, values = {}, name, plain = false }) => {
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

  // The wording, with each value dropped into its place and WhatsApp's
  // *bold* / _italic_ applied. {name} is the client's own name, as it is in
  // a broadcast.
  const body = String(template.body || "");
  const slot = (n) => {
    const typed = String(values[n] ?? "").replace(/\{name\}/gi, name || "their name");
    if (!typed.trim()) return <span className="crm-phone-slot">{`{{${n}}}`}</span>;
    return plain ? typed : <span className="crm-phone-filled">{typed}</span>;
  };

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
              <WaText text={body} slot={slot} />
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

const HEADER_MEDIA = { DOCUMENT: "📄 Document", IMAGE: "🖼️ Image", VIDEO: "🎬 Video" };

/** The body with each {{n}} replaced by its saved example, as the client reads it. */
const fillExamples = (body, examples = {}) => (
  <WaText
    text={body}
    slot={(n) => {
      const value = examples?.[n] ?? examples?.[String(n)];
      return value ? <span>{value}</span> : <span className="wa-tpl-slot">{`{{${n}}}`}</span>;
    }}
  />
);

/** A template card drawn as the WhatsApp message the client receives. */
const TemplateCardPreview = ({ t }) => (
  <div className="wa-tpl-wall">
    <div className="wa-tpl-bubble">
      {t.headerTakesMedia ? (
        <div className="wa-tpl-media">{HEADER_MEDIA[t.headerFormat] || "Attachment"}</div>
      ) : t.header ? (
        <div className="wa-tpl-header">{t.header}</div>
      ) : null}
      {t.body ? (
        <div className="wa-tpl-text">{fillExamples(t.body, t.examples)}</div>
      ) : (
        <div className="wa-tpl-text crm-muted">Wapzio did not return this one&apos;s wording.</div>
      )}
      {t.footer ? <div className="wa-tpl-footer">{t.footer}</div> : null}
      <div className="wa-tpl-time">{timeOf(new Date())}</div>
    </div>
    {t.urlButton ? (
      <div className="wa-tpl-button">↗ {t.urlButton.text || "Open"}</div>
    ) : null}
  </div>
);

/**
 * Send one approved template to one client, straight from its card: pick the
 * client, fill the blanks, send. The same call the client page uses.
 */
const SendTemplateModal = ({ template, onClose }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [client, setClient] = useState(null);
  const [values, setValues] = useState({});
  const [activeSlot, setActiveSlot] = useState(null);
  const [headerUrl, setHeaderUrl] = useState("");
  const [buttonLink, setButtonLink] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  // Client search, a moment after typing stops.
  useEffect(() => {
    if (client) return undefined;
    const timer = setTimeout(() => {
      crmApi
        .clients({ q: query.trim() || undefined, limit: 8 })
        .then((d) => setResults((d.clients || []).filter((c) => c.phone)))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, client]);

  const needsFile = template.headerTakesMedia && !headerUrl.trim();
  const needsLink =
    template.urlButton?.takesParam && !template.urlButton.document && !buttonLink.trim();
  const missing = unfilledBlanks(template.body, template.variableCount, values);

  const send = async () => {
    if (!client || sending) return;
    setSending(true);
    setError("");
    try {
      const data = await crmApi.whatsappSendTemplate(client.id, {
        templateName: template.name,
        variables: values,
        ...(template.headerTakesMedia ? { headerMediaUrl: headerUrl.trim() } : {}),
        ...(template.urlButton?.takesParam ? { buttonParam: buttonLink.trim() } : {}),
      });
      setDone(data.message || `Sent to ${client.name}.`);
    } catch (err) {
      setError(errorMessage(err, "Could not send this template."));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered className="crm-modal">
      <Modal.Header closeButton>
        <Modal.Title>Send “{template.name}”</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {done ? (
          <div className="wa-send-done">
            <div className="wa-send-done-tick">✓</div>
            <strong>{done}</strong>
            <button type="button" className="crm-btn crm-btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <>
            <label className="crm-label">To</label>
            {client ? (
              <div className="wa-send-to">
                <ContactAvatar name={client.name} />
                <span className="wa-send-to-who">
                  <strong>{contactLabel(client.name, client.phone)}</strong>
                  <small>{formatPhone(client.phone)}</small>
                </span>
                <button type="button" className="crm-link" onClick={() => setClient(null)}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <input
                  className="crm-input wa-search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a client by name or number"
                />
                <div className="wa-send-results">
                  {results.length ? (
                    results.map((c) => (
                      <button type="button" key={c.id} className="wa-send-result" onClick={() => setClient(c)}>
                        <ContactAvatar name={c.name} />
                        <span className="wa-send-to-who">
                          <strong>{contactLabel(c.name, c.phone)}</strong>
                          <small>{formatPhone(c.phone)}</small>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="crm-muted crm-small">No clients with a phone number match.</p>
                  )}
                </div>
              </>
            )}

            {client ? (
              <div className="wa-send-form">
                {template.headerTakesMedia ? (
                  <div className="crm-field">
                    <label className="crm-label">
                      {template.headerFormat === "DOCUMENT" ? "Document link (PDF)" : "Image or video link"}
                    </label>
                    <input
                      className="crm-input"
                      value={headerUrl}
                      onChange={(e) => setHeaderUrl(e.target.value)}
                      placeholder="https://…"
                    />
                  </div>
                ) : null}
                <TemplateSlots
                  body={template.body || null}
                  count={template.variableCount || (template.body ? 0 : 3)}
                  examples={template.examples}
                  values={values}
                  onFocusSlot={setActiveSlot}
                  onChange={(n, value) => setValues((v) => ({ ...v, [n]: value }))}
                />
                <ButtonLinkField urlButton={template.urlButton} value={buttonLink} onChange={setButtonLink} />
                {template.body ? (
                  <TemplatePreviewBubble
                    body={template.body}
                    values={values}
                    examples={template.examples}
                    activeSlot={activeSlot}
                  />
                ) : null}
                <UnfilledNote missing={missing} />
              </div>
            ) : null}

            {error ? <div className="crm-error">{error}</div> : null}
          </>
        )}
      </Modal.Body>
      {!done ? (
        <Modal.Footer>
          <button type="button" className="crm-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="crm-btn crm-btn-primary"
            disabled={!client || sending || needsFile || needsLink || missing.length > 0}
            onClick={send}
          >
            <WhatsAppIcon /> {sending ? "Sending…" : "Send"}
          </button>
        </Modal.Footer>
      ) : null}
    </Modal>
  );
};

const CATEGORY_LABELS = { utility: "Utility", marketing: "Marketing", authentication: "Login code" };

/* ─── New template ──────────────────────────────────────────────────────── */

const NEW_CATEGORIES = [
  { id: "UTILITY", label: "Utility", hint: "Booking updates, reminders, receipts." },
  { id: "MARKETING", label: "Marketing", hint: "Offers, announcements, anything promotional." },
  { id: "AUTHENTICATION", label: "Login code", hint: "One-time passcodes. WhatsApp writes the message itself." },
];

// Every code LANGUAGE_NAMES knows, with the English variants told apart.
const NEW_LANGUAGES = Object.keys(LANGUAGE_NAMES).map((code) => ({
  code,
  label: code === "en_US" ? "English (US)" : code === "en_GB" ? "English (UK)" : LANGUAGE_NAMES[code],
}));

const PLACEHOLDER_RE = /\{\{\s*(\d+)\s*\}\}/g;

/** The distinct {{n}} numbers in a body, in numeric order. */
const variablesIn = (body) =>
  [...new Set([...String(body || "").matchAll(PLACEHOLDER_RE)].map((m) => m[1]))].sort(
    (a, b) => Number(a) - Number(b)
  );

/**
 * The same rules as validateTemplateSpec on the server, checked before
 * sending so the vendor is told while still looking at the form. One stricter:
 * every example must actually say something, not just exist.
 */
const templateProblem = ({ templateName, wabaId, category, body, headerText }, examples) => {
  const name = String(templateName || "").trim().toLowerCase();
  if (!name) return "Give the template a name.";
  if (!/^[a-z0-9_]{1,512}$/.test(name)) {
    return "A template name may use only lowercase letters, numbers and underscores.";
  }
  const waba = String(wabaId || "").trim();
  if (!waba) return "Enter the WhatsApp Business Account ID this template belongs to.";
  if (!/^[0-9]{5,}$/.test(waba)) {
    return "A WhatsApp Business Account ID is a long number, like 1248119146671221.";
  }
  if (!["MARKETING", "UTILITY", "AUTHENTICATION"].includes(category)) {
    return "Category must be Marketing, Utility or Authentication.";
  }
  if (category === "AUTHENTICATION") return "";
  if (!String(body || "").trim()) return "Write the message body.";
  // Meta wants an example for a header variable too, and this form has no
  // box for one, so a header stays plain text.
  if (/\{\{/.test(headerText || "")) return "The header cannot contain a variable. Put it in the body.";
  // WhatsApp numbers variables {{1}}, {{2}}, {{3}}… in order. A gap (e.g. only
  // {{2}}) is refused by Meta with an unreadable "components" error.
  const used = [...new Set(variablesIn(body).map(Number))].sort((a, b) => a - b);
  if (used.some((n, i) => n !== i + 1)) {
    const expected = used.map((_, i) => `{{${i + 1}}}`).join(", ");
    return `Number the variables in order starting from {{1}}: use ${expected}.`;
  }
  // Meta also refuses a body that starts or ends with a variable.
  const trimmed = String(body).trim();
  if (/^\{\{\s*\d+\s*\}\}/.test(trimmed) || /\{\{\s*\d+\s*\}\}$/.test(trimmed)) {
    return "The message cannot start or end with a variable. Add a word before or after it.";
  }
  const missing = variablesIn(body).filter((k) => !String(examples[k] || "").trim());
  if (missing.length) {
    return `Give an example for ${missing.length === 1 ? "variable" : "variables"} ${missing
      .map((k) => `{{${k}}}`)
      .join(", ")} — Meta rejects a template without them.`;
  }
  return "";
};

const CreateTemplateModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState({
    templateName: "",
    category: "UTILITY",
    language: "en_US",
    headerText: "",
    body: "",
    footerText: "",
    wabaId: "",
  });
  const [examples, setExamples] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [wabaLoading, setWabaLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const bodyRef = useRef(null);

  // The account the template is filed under. Asked of Wapzio first; the id
  // saved in Settings is the fallback when Wapzio lists nothing.
  useEffect(() => {
    let alive = true;
    Promise.all([
      crmApi.whatsappWaba().catch(() => ({ accounts: [] })),
      crmApi.whatsapp().catch(() => ({})),
    ]).then(([waba, status]) => {
      if (!alive) return;
      const list = (waba.accounts || []).filter((a) => a.id).map((a) => ({ ...a, id: String(a.id) }));
      const saved = status?.whatsapp?.wabaId ? String(status.whatsapp.wabaId) : "";
      setAccounts(list);
      setForm((f) => ({
        ...f,
        wabaId: f.wabaId || (list.find((a) => a.id === saved) ? saved : list[0]?.id || saved || ""),
      }));
      setWabaLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setError("");
  };

  const isAuth = form.category === "AUTHENTICATION";
  const used = isAuth ? [] : variablesIn(form.body);
  const problem = templateProblem(form, examples);
  const nameBad = form.templateName && !/^[a-z0-9_]{1,512}$/.test(form.templateName.trim());

  // Drops the next {{n}} where the cursor is, and leaves the cursor after it.
  const addVariable = () => {
    const nums = variablesIn(form.body).map(Number);
    const token = `{{${nums.length ? Math.max(...nums) + 1 : 1}}}`;
    const el = bodyRef.current;
    const start = el ? el.selectionStart ?? form.body.length : form.body.length;
    const end = el ? el.selectionEnd ?? start : start;
    const next = form.body.slice(0, start) + token + form.body.slice(end);
    set({ body: next });
    requestAnimationFrame(() => {
      if (!bodyRef.current) return;
      bodyRef.current.focus();
      bodyRef.current.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await crmApi.createWhatsappTemplate({
        templateName: form.templateName.trim().toLowerCase(),
        wabaId: form.wabaId.trim(),
        category: form.category,
        language: form.language,
        ...(!isAuth && form.headerText.trim() ? { headerText: form.headerText.trim() } : {}),
        ...(!isAuth ? { body: form.body.trim() } : {}),
        ...(!isAuth && form.footerText.trim() ? { footerText: form.footerText.trim() } : {}),
        variableExamples: used.map((key) => ({ key, example: String(examples[key]).trim() })),
      });
      onCreated(result);
    } catch (err) {
      setError(errorMessage(err, "Could not submit this template."));
    } finally {
      setSaving(false);
    }
  };

  const showWabaField = !wabaLoading && accounts.length !== 1;

  return (
    <Modal show onHide={saving ? undefined : onClose} centered size="lg" className="crm-modal wa-create-modal">
      <form onSubmit={submit} noValidate>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>New template</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="wa-create">
            <div className="wa-create-form">
              <div className="crm-field">
                <label className="crm-label" htmlFor="wa-new-name">Name</label>
                <input
                  id="wa-new-name"
                  className="crm-input"
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={512}
                  value={form.templateName}
                  // Meta's names are lowercase with underscores; what is typed
                  // is shown exactly as it will be created.
                  onChange={(e) => set({ templateName: e.target.value.toLowerCase().replace(/[\s-]+/g, "_") })}
                  placeholder="booking_confirmed"
                />
                <div className={`crm-hint ${nameBad ? "wa-create-bad" : ""}`}>
                  Lowercase letters, numbers and underscores. Spaces become underscores.
                </div>
              </div>

              <div className="crm-grid-2">
                <div className="crm-field">
                  <label className="crm-label" htmlFor="wa-new-category">Category</label>
                  <select
                    id="wa-new-category"
                    className="crm-input"
                    value={form.category}
                    onChange={(e) => set({ category: e.target.value })}
                  >
                    {NEW_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="crm-hint">{NEW_CATEGORIES.find((c) => c.id === form.category)?.hint}</div>
                </div>
                <div className="crm-field">
                  <label className="crm-label" htmlFor="wa-new-language">Language</label>
                  <select
                    id="wa-new-language"
                    className="crm-input"
                    value={form.language}
                    onChange={(e) => set({ language: e.target.value })}
                  >
                    {NEW_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!isAuth ? (
                <>
                  <div className="crm-field">
                    <label className="crm-label" htmlFor="wa-new-header">Header (optional)</label>
                    <input
                      id="wa-new-header"
                      className="crm-input"
                      maxLength={60}
                      value={form.headerText}
                      onChange={(e) => set({ headerText: e.target.value })}
                      placeholder="Booking confirmed"
                    />
                  </div>

                  <div className="crm-field">
                    <div className="wa-create-label-row">
                      <label className="crm-label" htmlFor="wa-new-body">Body</label>
                      <button type="button" className="crm-link wa-create-addvar" onClick={addVariable}>
                        + Add variable
                      </button>
                    </div>
                    <textarea
                      id="wa-new-body"
                      ref={bodyRef}
                      className="crm-input"
                      rows={5}
                      maxLength={1024}
                      value={form.body}
                      onChange={(e) => set({ body: e.target.value })}
                      placeholder="Hi {{1}}, your booking for {{2}} is confirmed."
                    />
                    <div className="crm-hint">
                      Variables like {"{{1}}"} are filled in each time you send. {form.body.length}/1024
                    </div>
                  </div>

                  {used.length ? (
                    <div className="wa-create-examples">
                      <div className="crm-hint wa-create-examples-hint">
                        Examples are shown to Meta&apos;s reviewer only. Every variable needs one.
                      </div>
                      {used.map((key) => (
                        <div className="crm-field" key={key}>
                          <label className="crm-label" htmlFor={`wa-new-ex-${key}`}>
                            {`Example for {{${key}}}`}
                          </label>
                          <input
                            id={`wa-new-ex-${key}`}
                            className={`crm-input ${tried && !String(examples[key] || "").trim() ? "wa-create-missing" : ""}`}
                            value={examples[key] || ""}
                            onChange={(e) => {
                              setExamples((x) => ({ ...x, [key]: e.target.value }));
                              setError("");
                            }}
                            placeholder={key === "1" ? "Ganesh" : "12 Feb"}
                            required
                          />
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="crm-field">
                    <label className="crm-label" htmlFor="wa-new-footer">Footer (optional)</label>
                    <input
                      id="wa-new-footer"
                      className="crm-input"
                      maxLength={60}
                      value={form.footerText}
                      onChange={(e) => set({ footerText: e.target.value })}
                      placeholder="Reply STOP to opt out"
                    />
                  </div>
                </>
              ) : null}

              {wabaLoading ? (
                <div className="crm-hint">Finding your WhatsApp Business account…</div>
              ) : showWabaField ? (
                <div className="crm-field">
                  <label className="crm-label" htmlFor="wa-new-waba">
                    {accounts.length ? "WhatsApp Business account" : "WhatsApp Business Account ID"}
                  </label>
                  {accounts.length ? (
                    <select
                      id="wa-new-waba"
                      className="crm-input"
                      value={form.wabaId}
                      onChange={(e) => set({ wabaId: e.target.value })}
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name ? `${a.name} · ${a.id}` : a.id}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        id="wa-new-waba"
                        className="crm-input"
                        inputMode="numeric"
                        value={form.wabaId}
                        onChange={(e) => set({ wabaId: e.target.value.replace(/\s/g, "") })}
                        placeholder="1248119146671221"
                      />
                      <div className="crm-hint">
                        We could not read this from Wapzio. It is the long number shown against your
                        WhatsApp Business Account in Wapzio.
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <div className="wa-create-preview">
              <div className="crm-label">Preview</div>
              <div className="wa-tpl-wall">
                <div className="wa-tpl-bubble">
                  {isAuth ? (
                    <div className="wa-tpl-text">
                      <strong>123456</strong> is your verification code. For your security, do not share
                      this code.
                    </div>
                  ) : (
                    <>
                      {form.headerText.trim() ? <div className="wa-tpl-header">{form.headerText}</div> : null}
                      <div className="wa-tpl-text">
                        {form.body.trim() ? (
                          fillExamples(form.body, examples)
                        ) : (
                          <span className="crm-muted">Your message appears here as you type.</span>
                        )}
                      </div>
                      {form.footerText.trim() ? <div className="wa-tpl-footer">{form.footerText}</div> : null}
                    </>
                  )}
                  <div className="wa-tpl-time">{timeOf(new Date())}</div>
                </div>
              </div>
              <div className="crm-hint">Meta approves new templates, usually within a few hours.</div>
            </div>
          </div>

          {error ? <div className="crm-error wa-create-error">{error}</div> : null}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="crm-btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="crm-btn crm-btn-primary" disabled={saving || wabaLoading}>
            {saving ? "Submitting…" : "Submit for approval"}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

const Templates = () => {
  const [templates, setTemplates] = useState(lastSeen.templates || []);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [language, setLanguage] = useState("");
  const [sendingTemplate, setSendingTemplate] = useState(null);
  const [hidden, setHidden] = useState(readHidden);
  const toggleHidden = (t) => {
    const next = new Set(hidden);
    if (next.has(templateKey(t))) next.delete(templateKey(t));
    else next.add(templateKey(t));
    writeHidden(next);
    setHidden(next);
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Which template is being looked at, by name and language.
  const [viewing, setViewing] = useState(null);
  // Only set when the wording did not come back, and then it says what did.
  const [wordingMissing, setWordingMissing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState("");
  // Team members cannot create templates (the server answers 403), so the
  // button is not offered to them. Same source CrmHome uses: summary.viewer.
  const [isMember, setIsMember] = useState(Boolean(lastSeen.isMember));
  useEffect(() => {
    if (lastSeen.isMember !== undefined) return undefined;
    let alive = true;
    crmApi
      .summary()
      .then((d) => {
        lastSeen.isMember = Boolean(d?.viewer?.isMember);
        if (alive) setIsMember(lastSeen.isMember);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const load = useCallback(async (isRefresh = false) => {
    // Only the first time. A refresh behind content already on screen is
    // better than replacing it with a spinner.
    setLoading(!lastSeen.templates);
    setError("");
    if (isRefresh) {
      setRefreshing(true);
      setRefreshMessage("Refreshing templates from Wapzio...");
    }
    try {
      const list = await crmApi.whatsappTemplates();
      setTemplates(list.templates || []);
      lastSeen.templates = list.templates || [];
      setWordingMissing(Boolean(list.wordingMissing));
      if (isRefresh) {
        setRefreshMessage(
          `Templates refreshed from Wapzio at ${new Date().toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
          })}.`
        );
      }
    } catch (err) {
      setError(errorMessage(err, "Could not read your templates."));
      if (isRefresh) setRefreshMessage("Wapzio refresh failed. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const hiddenCount = templates.filter((t) => hidden.has(templateKey(t))).length;
  // "Hidden" is a filter of its own; every other filter leaves hidden ones out.
  const unhidden = templates.filter((t) => !hidden.has(templateKey(t)));
  const counts = unhidden.reduce(
    (acc, t) => ({ ...acc, [t.status]: (acc[t.status] || 0) + 1 }),
    { all: unhidden.length, hidden: hiddenCount }
  );
  const term = search.trim().toLowerCase();
  const shown = templates.filter(
    (t) =>
      (filter === "hidden" ? hidden.has(templateKey(t)) : !hidden.has(templateKey(t))) &&
      (filter === "all" || filter === "hidden" || t.status === filter) &&
      (!category || String(t.category || "").toLowerCase() === category) &&
      (!language || languageName(t.language) === language) &&
      (!term || `${t.name} ${t.body || ""}`.toLowerCase().includes(term))
  );
  const categories = [...new Set(templates.map((t) => String(t.category || "").toLowerCase()).filter(Boolean))];
  const languages = [...new Set(templates.map((t) => languageName(t.language)).filter(Boolean))];

  if (loading) return <Spinner />;

  return (
    <>
      {error ? <div className="crm-error">{error}</div> : null}

      {/* Created here or in Wapzio; either way Meta approves, not us. */}
      <div className="crm-managed wa-tpl-toolbar">
        <span className="crm-hint">
          {isMember
            ? "Only the account owner can create templates."
            : "Create here or in Wapzio. WhatsApp approves new templates within a few hours."}
        </span>
        <span className="wa-tpl-toolbar-actions">
          <button type="button" className="crm-btn crm-btn-sm" onClick={() => load(true)} disabled={refreshing}>
            {refreshing ? "Refreshing..." : "Refresh from Wapzio"}
          </button>
          {!isMember ? (
            <button type="button" className="crm-btn crm-btn-sm crm-btn-primary" onClick={() => setCreating(true)}>
              + New template
            </button>
          ) : null}
        </span>
      </div>
      {refreshMessage ? <div className="crm-notice crm-notice-info">{refreshMessage}</div> : null}

      {created ? (
        <div className="crm-notice crm-notice-info">
          {created}
          <button type="button" className="crm-link wa-notice-close" onClick={() => setCreated("")}>
            Dismiss
          </button>
        </div>
      ) : null}

      {creating ? (
        <CreateTemplateModal
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setCreating(false);
            setCreated(
              result?.message ||
                "Template submitted. Meta usually decides within a few hours; it cannot be used until approved."
            );
            // Clear anything that could hide it, and show it under Pending.
            setSearch("");
            setCategory("");
            setLanguage("");
            setFilter("pending");
            load();
          }}
        />
      ) : null}

      {/* Only when there are templates whose text is missing. The provider's
          own answer goes to the server log: it means nothing to a vendor. */}
      {wordingMissing ? (
        <div className="crm-notice crm-notice-warn">
          We can't show the text of some templates right now. You can still send them as usual.
        </div>
      ) : null}

      {/* The template as the client receives it, filled in with the example
          values saved with it in Wapzio, in WhatsApp's own colours. */}
      <Modal show={Boolean(viewing)} onHide={() => setViewing(null)} centered className="crm-modal">
        {viewing ? (
          <>
            <Modal.Header closeButton>
              <Modal.Title>{viewing.name}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <div className="crm-hint crm-tpl-modal-meta">
                {languageName(viewing.language) || "—"} · {(viewing.category || "—").toLowerCase()}
                {Object.keys(viewing.examples || {}).length
                  ? " · shown with the examples saved in Wapzio"
                  : ""}
              </div>
              <TemplateBubble template={viewing} values={viewing.examples || {}} plain />
            </Modal.Body>
          </>
        ) : null}
      </Modal>

      {sendingTemplate ? (
        <SendTemplateModal template={sendingTemplate} onClose={() => setSendingTemplate(null)} />
      ) : null}

      {templates.length ? (
        <div className="wa-tpl-filters">
          <input
            className="crm-input wa-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates"
          />
          <div className="wa-chip-row">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`wa-chip ${filter === f.key ? "is-active" : ""}`}
                onClick={() => setFilter(f.key)}
              >
                {f.label} {counts[f.key] || 0}
              </button>
            ))}
            {hiddenCount ? (
              <button
                type="button"
                className={`wa-chip ${filter === "hidden" ? "is-active" : ""}`}
                onClick={() => setFilter("hidden")}
              >
                Hidden {hiddenCount}
              </button>
            ) : null}
            {categories.length > 1 ? (
              <select
                className={`wa-chip wa-chip-select ${category ? "is-active" : ""}`}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Type"
              >
                <option value="">All types</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c] || c}
                  </option>
                ))}
              </select>
            ) : null}
            {languages.length > 1 ? (
              <select
                className={`wa-chip wa-chip-select ${language ? "is-active" : ""}`}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label="Language"
              >
                <option value="">All languages</option>
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>
      ) : null}

      {!templates.length ? (
        <p className="crm-muted">No templates on this account yet.</p>
      ) : !shown.length ? (
        <p className="crm-muted">No templates match.</p>
      ) : (
        <div className="crm-tpl-grid wa-tpl-grid">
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

              {/* As the client receives it, with the saved examples filled in. */}
              <button
                type="button"
                className="wa-tpl-open"
                onClick={() => setViewing(t)}
                title="See the message as the client receives it"
              >
                <TemplateCardPreview t={t} />
              </button>

              {t.status === "pending" ? (
                <div className="crm-tpl-note">
                  Waiting on Meta
                  {t.submittedBy ? ` · submitted by ${t.submittedBy}` : ""}
                </div>
              ) : null}

              <div className="crm-tpl-foot">
                <span className="crm-chip">
                  {CATEGORY_LABELS[String(t.category || "").toLowerCase()] || (t.category || "—").toLowerCase()}
                </span>
                <span className="crm-tpl-lang">{languageName(t.language) || "—"}</span>
                <span className="wa-tpl-actions">
                  <button
                    type="button"
                    className="crm-link wa-tpl-hide"
                    onClick={() => toggleHidden(t)}
                    title={hidden.has(templateKey(t)) ? "Show this template again" : "Hide this template from your lists"}
                  >
                    {hidden.has(templateKey(t)) ? "Unhide" : "Hide"}
                  </button>
                  {t.status === "approved" ? (
                    <button type="button" className="wa-tpl-send" onClick={() => setSendingTemplate(t)}>
                      <WhatsAppIcon /> Send
                    </button>
                  ) : null}
                </span>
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
      setTemplates(visibleOnly((temps.templates || []).filter((t) => t.status === "approved")));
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
    return unfilledMessage(unfilledBlanks(chosen?.body, chosen?.variableCount, variables));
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
  // The ending of the template's button link, when it has one that needs it.
  const [buttonLink, setButtonLink] = useState("");
  // Which blank the cursor is in, so the preview can point at it.
  const [activeSlot, setActiveSlot] = useState(null);

  const chosen = templates.find((t) => t.name === templateName);
  const missing = chosen ? unfilledBlanks(chosen.body, chosen.variableCount, values) : [];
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
          ...(chosen?.urlButton?.takesParam ? { buttonParam: buttonLink.trim() } : {}),
        });
        setTemplateName("");
        setValues({});
        setHeaderUrl("");
        setButtonLink("");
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
        <div className="crm-inbox-modes wa-modes">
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
          {buttons.length ? (
            <ReplyButtonsEditor buttons={buttons} onChange={setButtons} />
          ) : null}
          {buttonProblem(buttons) ? <div className="crm-error">{buttonProblem(buttons)}</div> : null}
          {/* WhatsApp's own bar: a rounded box and a round green send button. */}
          <div className="wa-compose-row">
            {!buttons.length ? (
              <button
                type="button"
                className="wa-compose-icon"
                title="Add reply buttons"
                aria-label="Add reply buttons"
                onClick={() => setButtons([""])}
              >
                +
              </button>
            ) : null}
            <textarea
              className="wa-compose-input"
              rows={1}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Message"
            />
            <button
              className="wa-send-btn"
              type="submit"
              aria-label="Send"
              disabled={sending || !text.trim() || Boolean(buttonProblem(buttons))}
            >
              {sending ? "…" : <SendGlyph />}
            </button>
          </div>
          <div className="wa-compose-hint">{windowLine(thread.window)}</div>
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
              setButtonLink("");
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

          <ButtonLinkField
            urlButton={chosen?.urlButton}
            value={buttonLink}
            onChange={(value) => {
              setButtonLink(value);
              if (error) setError("");
            }}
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

          {/* The note sits in the pinned Send row, so the reason the button is
              off is on screen whenever the button is. */}
          <div className="crm-inbox-send">
            {missing.length ? (
              <UnfilledNote missing={missing} />
            ) : (
              <span className="crm-hint">
                {thread.clientId ? "" : "This number is not one of your clients yet."}
              </span>
            )}
            <button
              className="crm-btn crm-btn-primary"
              type="submit"
              disabled={
                sending ||
                !templateName ||
                missing.length > 0 ||
                (chosen?.headerTakesMedia && !headerUrl.trim()) ||
                (chosen?.urlButton?.takesParam && !chosen.urlButton.document && !buttonLink.trim())
              }
            >
              <WhatsAppIcon /> {sending ? "Sending…" : "Send template"}
            </button>
          </div>
        </>
      )}
    </form>
  );
};

const SendGlyph = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path fill="currentColor" d="M1.101 21.757 23.8 12.028 1.101 2.3l.011 7.912 13.623 1.816-13.623 1.817-.011 7.912z" />
  </svg>
);

/** WhatsApp's ticks: one grey, two grey, two blue. */
const Ticks = ({ status }) => {
  if (status === "failed") return <span className="wa-tick is-failed">!</span>;
  if (status === "queued") return <span className="wa-tick">🕓</span>;
  if (status === "sent") return <span className="wa-tick">✓</span>;
  if (status === "delivered") return <span className="wa-tick">✓✓</span>;
  if (status === "read") return <span className="wa-tick is-read">✓✓</span>;
  return null;
};

const isDesktop = () =>
  typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;

const Chats = ({ startWith = null }) => {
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
        setTemplates(visibleOnly((temps.templates || []).filter((t) => t.status === "approved")));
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
  // The whole chat fills the window below it, so the message box is on
  // screen without scrolling the page.
  const inboxRef = useFillHeight({ min: 400 });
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
    // Phones show the list first, like WhatsApp; a chat opens on tap.
    if (openKey || !threads.length) return;
    // Sent here from another tab to one person: that chat, on a phone too.
    if (startWith && threads.some((t) => t.key === startWith)) open(startWith);
    else if (isDesktop()) open(threads[0].key);
  }, [threads, openKey, open, startWith]);

  if (loading) return <Spinner />;

  const term = search.trim().toLowerCase();
  const shown = threads.filter((t) => {
    if (unreadOnly && !t.unread) return false;
    if (!term) return true;
    // The number as shown (+91 77578 72473) as well as as stored, so it is
    // found however it is typed.
    return `${t.name || ""} ${t.number || ""} ${formatPhone(t.number)}`.toLowerCase().includes(term);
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

      <div ref={inboxRef} className={`crm-inbox wa-ui ${openKey ? "has-open" : ""}`}>
        <div className="crm-inbox-list">
          <input
            className="crm-input wa-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
          />
          <div className="crm-tabs crm-tabs-sm wa-chips">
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
                className={`crm-inbox-row ${openKey === t.key ? "is-open" : ""} ${t.unread ? "is-unread" : ""}`}
                onClick={() => open(t.key)}
              >
                <ContactAvatar name={t.name} />
                <span className="crm-inbox-who">
                  <span className="crm-inbox-name">{contactLabel(t.name, t.number)}</span>
                  <span className="crm-inbox-last">
                    {t.lastDirection === "out" ? "You: " : ""}
                    {plainWhatsApp(t.lastMessage)}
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
          {!openKey ? (
            <div className="wa-empty">Select a chat to start messaging.</div>
          ) : !thread ? (
            <Spinner />
          ) : (
            <>
              <div className="crm-inbox-head">
                <button
                  type="button"
                  className="wa-back"
                  aria-label="Back to chats"
                  onClick={() => {
                    setOpenKey(null);
                    setThread(null);
                  }}
                >
                  ←
                </button>
                <ContactAvatar name={thread.name} />
                <span>
                  <span className="crm-inbox-name">{contactLabel(thread.name, thread.number)}</span>
                  {/* The number under the name; not again when the number is
                      the name, and never Wapzio's id ("IN.1449…"). */}
                  {formatPhone(thread.number) && formatPhone(thread.number) !== contactLabel(thread.name, thread.number) ? (
                    <span className="crm-inbox-last">{formatPhone(thread.number)}</span>
                  ) : null}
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
                      <div
                        className={`crm-bubble ${m.direction === "in" ? "is-them" : "is-us"}`}
                        title={m.direction === "out" && m.actorName ? `Sent by ${m.actorName}` : undefined}
                      >
                        {m.direction === "in" && m.kind === "interactive" ? (
                          <div className="crm-bubble-tapped">Tapped a button</div>
                        ) : null}
                        {/* Which template this was, in words, above its message. */}
                        {m.template && !isPlaceholder(m.body) && m.body ? (
                          <div className="crm-bubble-tapped" title={m.template}>
                            Template · {templateLabel(m.template)}
                          </div>
                        ) : null}
                        {m.body && !isPlaceholder(m.body) ? (
                          <div className="crm-bubble-text">
                            <WaText text={m.body} />
                          </div>
                        ) : null}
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
                        {/* "📷 Photo", "📄 Document": what it is, not its mime type. */}
                        {m.mediaUrl ? (
                          <a className="crm-bubble-file" href={m.mediaUrl} target="_blank" rel="noreferrer">
                            {KIND_LABELS[mediaKind(m.kind, m.mediaType)] || "📎 File"}
                          </a>
                        ) : null}
                        {/* Nothing else to show: say what it was, in words. Never
                            Wapzio's "Unsupported message type" or a raw name. */}
                        {(!m.body || isPlaceholder(m.body)) && !m.mediaUrl && !(m.direction === "in" && m.kind === "interactive") ? (
                          <div className="crm-bubble-text crm-muted">
                            {m.template
                              ? `Template: ${templateLabel(m.template)}`
                              : KIND_LABELS[m.kind === "file" ? mediaKind(m.kind, m.mediaType) : m.kind] || UNKNOWN}
                          </div>
                        ) : null}
                        <div className="crm-bubble-foot">
                          {timeOf(m.at)}
                          {m.direction === "out" ? <Ticks status={m.status} /> : null}
                        </div>

                      </div>
                    </React.Fragment>
                  ))
                )}
              </div>

              {/* Once, where it is acted on, and only while the latest thing
                  sent is the one that failed - a later successful send means
                  the problem is behind you, and the failed bubble still says
                  so in its own place. */}
              {(() => {
                const lastOut = thread.messages.filter((m) => m.direction === "out").slice(-1)[0];
                return lastOut?.status === "failed" ? (
                  <div className="crm-chat-problem">{lastOut.error || "This did not send."}</div>
                ) : null;
              })()}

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
                  <td>{formatPhone(c.phone) || "—"}</td>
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
        are on the Chats tab.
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
                    {m.template ? (
                      <div className="crm-muted crm-small" title={m.template}>
                        {templateLabel(m.template)}
                      </div>
                    ) : null}
                  </td>
                  {/* The same two lines in every row: who, then the
                      number under it. Half the rows were a bold number and
                      half a plain name, which read as two kinds of row. */}
                  <td>
                    <div className="crm-strong">{m.client || "Not a client yet"}</div>
                    <div className="crm-muted crm-small">{formatPhone(m.to)}</div>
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

const SETTINGS_INTEGRATIONS = "/vendor-dashboard/vendor-setting?tab=integrations";

/** Shown instead of the tabs until a WhatsApp account is connected. */
const NotConnected = () => (
  <div className="wa-not-connected" role="status">
    <span className="wa-not-connected-icon" aria-hidden="true">
      <WhatsAppIcon size={28} />
    </span>
    <h4 className="wa-not-connected-title">WhatsApp isn&apos;t connected yet</h4>
    <p className="crm-muted mb-3">
      Connect your WhatsApp Business account once, and you can chat with couples, send templates and
      broadcasts, and share quotations from here.
    </p>
    <Link to={SETTINGS_INTEGRATIONS} className="crm-btn crm-btn-primary">
      Connect WhatsApp
    </Link>
  </div>
);

const WhatsAppWorkspace = ({ onBack }) => {
  // Chats first: it is what a vendor opens this page to do.
  const [tab, setTab] = useState("chats");
  // null while asking; on an error (e.g. a team login that may not read the
  // connection) the tabs show as before and each explains its own problem.
  const [connection, setConnection] = useState(lastSeen.connection ?? null);

  useEffect(() => {
    let live = true;
    crmApi
      .whatsapp()
      .then((data) => {
        const state = data?.whatsapp ?? data ?? {};
        // Configured but failing is still "connected": the tabs say what is wrong.
        const next = state.connected || state.baseUrl ? "connected" : "missing";
        lastSeen.connection = next;
        if (live) setConnection(next);
      })
      .catch(() => live && setConnection("unknown"));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="crm-card crm-card-pad">
      <div className="crm-head">
        <div>
          {/* The page's title is the dashboard's PageHeader. */}
          <p className="crm-muted mb-0 wa-subtitle">
            Chat with couples and send messages from your WhatsApp Business number. Messages go through{" "}
            <abbr title="Wapzio is the WhatsApp Business service you connect in Settings → Integrations. It sends and receives messages for your number.">
              Wapzio
            </abbr>
            , the WhatsApp service you connect in Settings.
          </p>
        </div>
        {onBack ? (
          <button className="crm-btn" onClick={onBack}>
            Back
          </button>
        ) : null}
      </div>

      {connection === null ? (
        <div className="py-4 text-center">
          <Spinner />
        </div>
      ) : connection === "missing" ? (
        <NotConnected />
      ) : (
        <WorkspaceTabs tab={tab} setTab={setTab} />
      )}
    </div>
  );
};

const WorkspaceTabs = ({ tab, setTab }) => {
  const [chatKey, setChatKey] = useState(null);
  const choose = (key) => {
    setChatKey(null);
    setTab(key);
  };
  return (
  <>

      <div className="crm-tabs wa-scroll-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`crm-tab ${tab === t.key ? "is-active" : ""}`}
            onClick={() => choose(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "chats" ? (
        <Chats key={chatKey || "all"} startWith={chatKey} />
      ) : tab === "salesperson" ? (
        <SalespersonTab
          onOpenChat={(phone) => {
            setChatKey(`p-${String(phone || "").replace(/\D/g, "").slice(-10)}`);
            setTab("chats");
          }}
        />
      ) : tab === "templates" ? (
        <Templates />
      ) : tab === "campaigns" ? (
        <Campaigns />
      ) : tab === "contacts" ? (
        <Contacts />
      ) : (
        <History />
      )}
  </>
  );
};

export default WhatsAppWorkspace;
