import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { Link } from "react-router-dom";
import { crmApi, errorMessage } from "./crmApi";
import { formatPhone } from "./phoneFormat";
import { Spinner } from "./crmUi";
import { useToast } from "../../../layouts/toasts/Toast";
import { answersText, setupSteps, visitLabel, waitedText } from "./salesperson";

/**
 * The WhatsApp salesperson: the switch, what is still missing before it can be
 * switched on, and the people who need a person. It writes by itself from the
 * vendor's own number, so this screen only shows what it did and what it could
 * not do.
 */

const PRICING = "/vendor-dashboard/vendor-store-front?section=vendor-pricing";
const SETTINGS = "/vendor-dashboard/vendor-setting?tab=integrations";

const STATUS = {
  approved: ["Approved", "crm-tone-green"],
  waiting: ["Waiting", "crm-tone-amber"],
  rejected: ["Rejected", "crm-tone-red"],
  different: ["Different wording", "crm-tone-red"],
  missing: ["Not sent yet", "crm-tone-grey"],
};

/* ─── Before it can start ───────────────────────────────────────────────── */

const Templates = ({ templates, error, busy, onSend, canSend }) => {
  const [open, setOpen] = useState(null);
  if (error) return <p className="crm-muted crm-small mb-0">{error}</p>;
  if (!templates) return <p className="crm-muted crm-small mb-0">Asking WhatsApp…</p>;
  const missing = templates.filter((t) => t.status === "missing" || !t.linked).length;
  return (
    <div className="wsp-templates">
      {missing > 0 && canSend ? (
        <button type="button" className="crm-btn crm-btn-primary" disabled={busy} onClick={onSend}>
          {busy ? "Sending…" : "Send templates for approval"}
        </button>
      ) : null}
      <ul className="wsp-list">
        {templates.map((t) => {
          const [label, tone] = STATUS[t.status] || STATUS.waiting;
          return (
            <li key={t.name}>
              <button type="button" className="wsp-template" aria-expanded={open === t.name} onClick={() => setOpen(open === t.name ? null : t.name)}>
                <span>{t.label}{t.needed ? " *" : ""}</span>
                <span className={`crm-badge ${tone}`}>{label}</span>
              </button>
              {open === t.name ? (
                <p className="crm-muted crm-small wsp-body">
                  {t.body}
                  {t.status === "different" ? <><br /><strong>A message with this name is already on your account with other blanks. Delete it in Wapzio, then send again.</strong></> : null}
                  {t.status === "rejected" ? <><br /><strong>WhatsApp refused this one. Change it in Wapzio and send it again from there.</strong></> : null}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="crm-muted crm-small mb-0">* Needed before you can switch on. The others start by themselves once approved. Approval takes from a few minutes to a day.</p>
    </div>
  );
};

const Start = ({ data, templates, templateError, busy, onSend, onSwitch }) => {
  const steps = setupSteps(data, templates);
  const ready = steps.every((s) => s.done || s.optional);
  const on = data.settings.enabled;
  const [show, setShow] = useState(false);
  const details = !on || show;
  return (
    <section className="crm-card crm-card-pad wsp-start">
      <div className="wsp-switch">
        <div>
          <h4 className="crm-card-title mb-1">WhatsApp salesperson is {on ? "on" : "off"}</h4>
          <p className="crm-muted mb-0">
            {on
              ? "It answers new enquiries from your WhatsApp number, sends the price, offers a visit and follows up. It stays silent in any chat you take over."
              : "It can answer every new enquiry from your own WhatsApp number, send the price, offer a visit and follow up. Nothing is sent until you switch it on."}
          </p>
        </div>
        <button type="button" className={`crm-btn ${on ? "" : "crm-btn-primary"}`} disabled={busy || (!on && !ready)} onClick={() => onSwitch(!on)}>
          {on ? "Switch off" : "Switch on"}
        </button>
      </div>
      {on ? (
        <button type="button" className="crm-btn crm-btn-ghost crm-btn-sm" aria-expanded={show} onClick={() => setShow(!show)}>
          {show ? "Hide messages and prices" : "Messages and prices"}
        </button>
      ) : null}
      {details ? (
        <ol className="wsp-steps">
          {steps.map((step) => (
            <li key={step.key} className={step.done ? "is-done" : ""}>
              <strong>{step.title}</strong>
              <span className={`crm-badge ${step.done ? "crm-tone-green" : "crm-tone-amber"}`}>{step.done ? "Done" : "To do"}</span>
              {step.text ? <p className="crm-muted crm-small mb-1">{step.text}</p> : null}
              {!step.done && step.link ? <Link className="crm-btn crm-btn-sm" to={step.link === "pricing" ? PRICING : SETTINGS}>{step.linkText}</Link> : null}
              {step.key === "templates" && data.connected ? (
                <Templates templates={templates} error={templateError} busy={busy} onSend={onSend} canSend />
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
};

/* ─── The people ────────────────────────────────────────────────────────── */

const Person = ({ chat, meeting, busy, onAct, onOpen, onVisit }) => (
  <li className="wsp-person">
    <div className="wsp-person-main">
      <strong>{chat.name}</strong> <span className="crm-muted crm-small">{formatPhone(chat.phone)}</span>
      {chat.needs ? <div className="wsp-why">{chat.needs}</div> : null}
      {chat.lastMessage ? <div className="crm-small">“{chat.lastMessage}”</div> : null}
      <div className="crm-muted crm-small">
        {[chat.needsSince && `Waiting ${waitedText(chat.needsSince)}`, answersText(chat.answers), chat.quote && `${chat.quote.name}, ₹${chat.quote.amount.toLocaleString("en-IN")} before GST`]
          .filter(Boolean).join(" · ")}
      </div>
    </div>
    <div className="crm-actions">
      {chat.stage === "visit_asked" ? (
        <button type="button" className="crm-btn crm-btn-sm crm-btn-primary" disabled={busy} onClick={() => onVisit(chat)}>Confirm the {meeting}</button>
      ) : null}
      <button type="button" className="crm-btn crm-btn-sm" onClick={() => onOpen(chat.phone)}>Open chat</button>
      {chat.takenOverAt || chat.paused ? (
        <button type="button" className="crm-btn crm-btn-sm" disabled={busy} onClick={() => onAct("give-back", chat)}>Give back to salesperson</button>
      ) : (
        <button type="button" className="crm-btn crm-btn-sm" disabled={busy} onClick={() => onAct("take", chat)}>Take over</button>
      )}
      {chat.needs && !chat.paused ? (
        <button type="button" className="crm-btn crm-btn-sm crm-btn-ghost" disabled={busy} onClick={() => onAct("done", chat)}>Done</button>
      ) : null}
    </div>
  </li>
);

const VisitModal = ({ chat, meeting, busy, onClose, onSave }) => {
  const [date, setDate] = useState(chat.visit?.date || "");
  const [time, setTime] = useState(chat.visit?.time || "");
  return (
    <Modal show centered onHide={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(chat, { date, time }); }}>
        <Modal.Header closeButton><Modal.Title as="h5">Confirm the {meeting} with {chat.name}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="crm-muted">They asked for {visitLabel(chat.visit)}. Change it if you agreed on another time. They get a WhatsApp message with the time.</p>
          <div className="crm-grid-2">
            <div className="crm-field">
              <label className="crm-label" htmlFor="wsp-date">Day</label>
              <input id="wsp-date" type="date" className="crm-input" required value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="crm-field">
              <label className="crm-label" htmlFor="wsp-time">Time</label>
              <input id="wsp-time" type="time" className="crm-input" required value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="crm-btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="crm-btn crm-btn-primary" disabled={busy}>Confirm and send</button>
        </Modal.Footer>
      </form>
    </Modal>
  );
};

/* ─── Settings ──────────────────────────────────────────────────────────── */

const Settings = ({ data, busy, onSave }) => {
  const s = data.settings;
  const [form, setForm] = useState({
    managerPhone: s.managerPhone || "", ownerPhone: s.ownerPhone || "", directionsUrl: s.directionsUrl || "", reviewUrl: s.reviewUrl || "",
    advancePercent: s.advancePercent, answerNewChats: s.answerNewChats,
    followUpDays: s.timing.followUpDays.join(", "), fromHour: s.timing.fromHour, toHour: s.timing.toHour,
    managerMinutes: s.timing.managerMinutes, ownerMinutes: s.timing.ownerMinutes,
    balanceDueDays: s.timing.balanceDueDays, balanceReminderDays: s.timing.balanceReminderDays.join(", "),
  });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const numbers = (text) => String(text).split(/[,\s]+/).filter(Boolean).map(Number);
  const submit = (e) => {
    e.preventDefault();
    onSave({
      managerPhone: form.managerPhone, ownerPhone: form.ownerPhone, directionsUrl: form.directionsUrl, reviewUrl: form.reviewUrl,
      advancePercent: Number(form.advancePercent), answerNewChats: form.answerNewChats,
      timing: {
        followUpDays: numbers(form.followUpDays), fromHour: Number(form.fromHour), toHour: Number(form.toHour),
        managerMinutes: Number(form.managerMinutes), ownerMinutes: Number(form.ownerMinutes),
        balanceDueDays: Number(form.balanceDueDays), balanceReminderDays: numbers(form.balanceReminderDays),
      },
    });
  };
  const field = (key, label, props = {}, help) => (
    <div className="crm-field">
      <label className="crm-label" htmlFor={`wsp-${key}`}>{label}</label>
      <input id={`wsp-${key}`} className="crm-input" value={form[key]} onChange={set(key)} {...props} />
      {help ? <div className="crm-muted crm-small">{help}</div> : null}
    </div>
  );
  return (
    <form onSubmit={submit} className="wsp-settings">
      <label className="wsp-check">
        <input type="checkbox" checked={form.answerNewChats} onChange={set("answerNewChats")} />
        <span>Also answer people who write to my WhatsApp number for the first time</span>
      </label>
      <div className="crm-grid-2">
        {field("managerPhone", "Manager’s mobile", { inputMode: "tel" })}
        {field("ownerPhone", "Owner’s mobile", { inputMode: "tel" })}
        {field("managerMinutes", "Tell the manager after (minutes)", { type: "number", min: 1 })}
        {field("ownerMinutes", "Tell the owner after (minutes)", { type: "number", min: 1 })}
        {data.type === "venue" ? field("directionsUrl", "Google Maps link", { type: "url", placeholder: data.directions }, "Left empty, the map pin of your listing is used.") : null}
        {field("reviewUrl", "Google review link", { type: "url", placeholder: "https://g.page/r/…/review" }, "Without it no review is asked for.")}
        {field("followUpDays", "Follow up after (days)", {}, "Up to three. They stop as soon as the client replies.")}
        {field("advancePercent", "Booking advance (%)", { type: "number", min: 1, max: 100 })}
        {field("fromHour", "Follow-ups from (hour)", { type: "number", min: 8, max: 20 })}
        {field("toHour", "Follow-ups until (hour)", { type: "number", min: 9, max: 21 }, "24-hour clock: 19 is 7 pm.")}
        {field("balanceDueDays", "Balance due (days before the event)", { type: "number", min: 0 })}
        {field("balanceReminderDays", "Balance reminders (days before)", {})}
      </div>
      <button type="submit" className="crm-btn crm-btn-primary" disabled={busy}>Save settings</button>
    </form>
  );
};

/* ─── The tab ───────────────────────────────────────────────────────────── */

const WEEK = [["enquiries", "Enquiries"], ["replies", "Replied"], ["visits", "Visits booked"], ["quotations", "Quotations sent"], ["bookings", "Bookings"]];

const SalespersonTab = ({ onOpenChat }) => {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [templates, setTemplates] = useState(null);
  const [templateError, setTemplateError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visit, setVisit] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await crmApi.salesperson());
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Could not open your WhatsApp salesperson."));
    }
  }, []);
  const loadTemplates = useCallback(async () => {
    try {
      setTemplates((await crmApi.salespersonTemplates()).templates);
      setTemplateError("");
    } catch (err) {
      setTemplateError(errorMessage(err, "WhatsApp did not answer. Try again in a minute."));
    }
  }, []);
  useEffect(() => {
    load();
    loadTemplates();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load, loadTemplates]);

  /** Runs one action, says what happened, and refreshes. */
  const act = async (work) => {
    setBusy(true);
    try {
      const result = await work();
      addToast(result.message || "Saved.", result.sent === false || result.failed?.length ? "error" : "success");
      await load();
      return true;
    } catch (err) {
      addToast(errorMessage(err), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) return <p role="alert">{error} <button type="button" className="crm-btn crm-btn-sm" onClick={load}>Try again</button></p>;
  if (!data) return <div className="py-4 text-center"><Spinner /></div>;

  const person = (chat) => (
    <Person
      key={chat.id} chat={chat} meeting={data.meeting} busy={busy} onOpen={onOpenChat} onVisit={setVisit}
      onAct={(action, c) => act(() => crmApi.salespersonChat(c.id, action))}
    />
  );
  const visits = [...data.visitsToday, ...data.visitsNext];
  const needed = new Set(data.needs.map((c) => c.id));
  const others = data.chats.filter((c) => !needed.has(c.id));

  return (
    <div className="wsp">
      <Start
        data={data} templates={templates} templateError={templateError} busy={busy}
        onSwitch={(enabled) => act(() => crmApi.switchSalesperson(enabled))}
        onSend={async () => { await act(() => crmApi.sendSalespersonTemplates()); loadTemplates(); }}
      />

      {data.settings.enabled || data.chats.length ? (
        <>
          <section>
            <h4 className="crm-card-title">Needs you{data.needs.length ? ` (${data.needs.length})` : ""}</h4>
            {data.needs.length ? <ul className="wsp-people">{data.needs.map(person)}</ul> : <p className="crm-muted">Nobody is waiting for you.</p>}
          </section>

          <section>
            <h4 className="crm-card-title">Today and the next 7 days</h4>
            {visits.length ? (
              <ul className="wsp-people">
                {visits.map((c) => (
                  <li key={c.id} className="wsp-person">
                    <div className="wsp-person-main"><strong>{visitLabel(c.visit)}</strong><div>{c.name} <span className="crm-muted crm-small">{formatPhone(c.phone)}</span></div></div>
                    <div className="crm-actions">
                      <button type="button" className="crm-btn crm-btn-sm" onClick={() => onOpenChat(c.phone)}>Open chat</button>
                      <button type="button" className="crm-btn crm-btn-sm" onClick={() => setVisit(c)}>Change the time</button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="crm-muted">No {data.meeting}s booked.</p>}
          </section>

          <section>
            <h4 className="crm-card-title">Last 7 days</h4>
            <div className="wsp-week">
              {WEEK.map(([key, label]) => (
                <div key={key}><strong>{data.week[key]}</strong><span className="crm-muted crm-small">{key === "visits" && data.meeting !== "visit" ? `${data.meeting[0].toUpperCase()}${data.meeting.slice(1)}s booked` : label}</span></div>
              ))}
            </div>
          </section>

          <section>
            <h4 className="crm-card-title">All chats</h4>
            {others.length ? (
              <ul className="wsp-people">
                {others.map((chat) => (
                  <li key={chat.id} className="wsp-person">
                    <div className="wsp-person-main">
                      <strong>{chat.name}</strong> <span className="crm-badge crm-tone-grey">{chat.stageLabel}</span>{" "}
                      {chat.optedOut ? <span className="crm-badge crm-tone-red">Asked to stop</span> : chat.takenOverAt ? <span className="crm-badge crm-tone-blue">{chat.takenOverBy ? `With ${chat.takenOverBy}` : "With your team"}</span> : null}
                      <div className="crm-muted crm-small">{answersText(chat.answers) || formatPhone(chat.phone)}</div>
                    </div>
                    <div className="crm-actions">
                      <button type="button" className="crm-btn crm-btn-sm" onClick={() => onOpenChat(chat.phone)}>Open chat</button>
                      {chat.stage === "closed" || chat.optedOut ? null : (
                        <button type="button" className="crm-btn crm-btn-sm" disabled={busy} onClick={() => act(() => crmApi.salespersonChat(chat.id, chat.takenOverAt ? "give-back" : "take"))}>
                          {chat.takenOverAt ? "Give back to salesperson" : "Take over"}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="crm-muted">No other chats yet.</p>}
          </section>
        </>
      ) : null}

      <details className="crm-card crm-card-pad">
        <summary className="crm-card-title mb-0">Settings</summary>
        <Settings data={data} busy={busy} onSave={(body) => act(() => crmApi.saveSalesperson(body))} />
      </details>

      {visit ? (
        <VisitModal
          chat={visit} meeting={data.meeting} busy={busy} onClose={() => setVisit(null)}
          onSave={async (chat, body) => { if (await act(() => crmApi.salespersonChat(chat.id, "visit", body))) setVisit(null); }}
        />
      ) : null}
    </div>
  );
};

export default SalespersonTab;
