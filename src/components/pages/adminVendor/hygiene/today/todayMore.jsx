// The rest of HygieneTrack's Today (opspilot-web features/today/*): "Fix These First" (unread notices grouped by
// cause), "Latest Summaries" (For you), and under "More For Today": performance today, today's checklists (counts and
// latest submissions), exceptions (with what waits for verification) and today's compliance score.
import { PiBellLight } from "react-icons/pi";
import React, { useEffect, useState } from "react";
import hygieneApi from "../hygieneApi";
import { BlockError, Chip, GoLink } from "./todayParts";
import { cardState } from "./todayData";
import { formatDate, mediumDateTime, mediumDay, qs, t } from "./todayUtils";

// ----- Fix These First ----------------------------------------------------------------------------------------------

const ORDER = [
  "critical", "heldMedical", "escalated", "notDelivered", "actionsOverdue", "documents", "dcoFlag",
  "notAssigned", "heldLeave", "actions", "registers", "optedOut", "monthlyReport", "other",
];
const TONE = {
  critical: "danger", heldMedical: "danger", escalated: "warning", notDelivered: "danger", actionsOverdue: "danger",
  documents: "warning", dcoFlag: "warning", notAssigned: "calm", heldLeave: "calm", actions: "info",
  registers: "info", optedOut: "info", monthlyReport: "info", other: "info",
};
const REGISTER_KINDS = {
  supplier_licence_due_soon: "suppliers",
  supplier_licence_overdue: "suppliers",
  batch_expiring: "batches",
  batch_expired: "batches",
  complaint_open_long: "complaints",
  ruco_handover_overdue: "oil",
  equipment_due_soon: "equipment",
  equipment_overdue: "equipment",
};
const registerTab = (kind) => REGISTER_KINDS[kind] ?? null;
const NAME_KEYS = ["employee_name", "sop_name", "title", "supplier_name", "equipment_name", "notice_number"];
const str = (n, k) => (typeof n.data?.[k] === "string" ? n.data[k] : "");

function groupOf(n) {
  switch (n.kind) {
    case "critical_alert":
      return "critical";
    case "run_not_delivered":
      return n.data?.reason === "no_medical_certificate"
        ? "heldMedical"
        : n.data?.reason === "assignee_on_leave"
          ? "heldLeave"
          : "notDelivered";
    case "run_escalated":
      return "escalated";
    case "run_not_assigned":
      return "notAssigned";
    case "action_overdue":
      return "actionsOverdue";
    case "action_assigned":
    case "action_open":
    case "action_completed":
      return "actions";
    case "document_due_soon":
    case "document_overdue":
    case "notice_deadline_near":
      return "documents";
    case "audit_flag_raised":
      return "dcoFlag";
    case "employee_opted_out":
      return "optedOut";
    case "monthly_report_published":
      return "monthlyReport";
    default:
      return registerTab(n.kind) ? "registers" : "other";
  }
}

/** Where a group is fixed, as [section, params] (HygieneTrack's fix-first hrefOf). */
function targetOf(key, notices) {
  const one = notices.length === 1 ? notices[0] : undefined;
  switch (key) {
    case "critical":
    case "dcoFlag": {
      const id = one ? str(one, "exception_id") : "";
      return ["exceptions", id ? { id } : {}];
    }
    case "heldMedical":
    case "optedOut":
      return ["people", {}];
    case "escalated":
    case "notDelivered":
    case "heldLeave":
      return ["checklists", {}];
    case "notAssigned":
      return ["schedules", {}];
    case "actionsOverdue":
      return ["actions", { overdue: "true" }];
    case "actions": {
      const id = one ? str(one, "action_id") : "";
      return ["actions", id ? { id } : {}];
    }
    case "documents":
      return [
        "settings",
        { tab: notices.every((n) => n.kind === "notice_deadline_near") ? "inspections" : "documents" },
      ];
    case "registers":
      return ["settings", { tab: "registers", register: (notices[0] && registerTab(notices[0].kind)) || "suppliers" }];
    case "monthlyReport":
      return ["reports", {}];
    default:
      return null;
  }
}

function groupNotices(notices) {
  const byKey = new Map();
  for (const n of notices) {
    if (n.read_at) continue;
    const key = groupOf(n);
    byKey.set(key, [...(byKey.get(key) ?? []), n]);
  }
  return ORDER.filter((k) => byKey.has(k)).map((key) => {
    const list = byKey.get(key) ?? [];
    const names = [];
    for (const n of list) {
      for (const k of NAME_KEYS) {
        const v = n.data?.[k];
        if (typeof v === "string" && v.trim() && !names.includes(v)) names.push(v);
      }
    }
    return { key, notices: list, names, target: targetOf(key, list) };
  });
}

/** One notice in HygieneTrack's words (components/shell/notification-bell.tsx NotificationItem). */
function noticeText(n) {
  const name = str(n, "employee_name");
  const checklist = str(n, "sop_name");
  const item = str(n, "item_text") || checklist;
  const title = str(n, "title");
  const at = str(n, "at") || str(n, "scheduled_for") || n.created_at;
  const date = mediumDateTime(at);
  const docKind = str(n, "document_kind") ? t(`fssai.kinds.${str(n, "document_kind")}`) : "";
  const docWhere = str(n, "property_name") || str(n, "employee_name");
  const place = docWhere ? ` (${docWhere})` : "";
  const due = str(n, "due_on") ? mediumDay(str(n, "due_on")) : "";
  const N = (k) => `today.notifications.${k}`;
  switch (n.kind) {
    case "employee_opted_out":
      return t(N("employee_opted_out"), { name, date });
    case "run_not_assigned":
      return t(N("run_not_assigned"), { checklist, date });
    case "run_not_delivered":
      return n.data?.reason === "no_medical_certificate"
        ? t(N("run_held_medical"), { checklist, date })
        : n.data?.reason === "assignee_on_leave"
          ? t(N("run_held_leave"), { checklist, date })
          : t(N("run_not_delivered"), { checklist, date });
    case "run_escalated":
      return t(N("run_escalated"), { checklist, name: name || t(N("nobody")), date });
    case "critical_alert":
      return t(N("critical_alert"), { item, checklist, date });
    case "action_assigned":
    case "action_open":
    case "action_completed":
    case "action_overdue":
      return t(N(n.kind), { title, date });
    case "audit_flag_raised":
      return t(N("audit_flag_raised"), { item, checklist, date });
    case "monthly_report_published":
      return t(N("monthly_report_published"), { month: str(n, "month_name"), date });
    case "document_due_soon":
    case "document_overdue":
      return t(N(n.kind), { kind: docKind, place, due, date });
    case "notice_deadline_near":
      return t(N("notice_deadline_near"), {
        number: str(n, "notice_number"),
        open: typeof n.data?.open === "number" ? n.data.open : 0,
        date,
      });
    case "supplier_licence_due_soon":
    case "supplier_licence_overdue":
      return t(N(n.kind), { supplier: str(n, "supplier_name"), place, due, date });
    case "batch_expiring":
    case "batch_expired":
      return t(N(n.kind), {
        count: typeof n.data?.count === "number" ? n.data.count : 0,
        items: Array.isArray(n.data?.items) ? n.data.items.filter((i) => typeof i === "string").join(", ") : "",
        place,
        date,
      });
    case "complaint_open_long":
      return t(N(n.kind), { nature: str(n, "nature"), place, date });
    case "ruco_handover_overdue":
      return t(N(n.kind), { fryer: str(n, "fryer"), place, date });
    case "equipment_due_soon":
    case "equipment_overdue":
      return t(N(n.kind), {
        record: str(n, "record_kind") === "service" ? t("recordKinds.service") : t("recordKinds.calibration"),
        equipment: str(n, "equipment_name"),
        place,
        due,
        date,
      });
    default:
      return t(N("unknown"), { date });
  }
}

/** The link after a notice ([label, section, params]) or null. */
function noticeLink(n) {
  const N = (k) => t(`today.notifications.${k}`);
  if (str(n, "action_id")) return [N("openAction"), "actions", { id: str(n, "action_id") }];
  if (str(n, "exception_id")) return [N("openException"), "exceptions", { id: str(n, "exception_id") }];
  if (n.kind === "notice_deadline_near" && str(n, "notice_id"))
    return [N("openNotice"), "settings", { tab: "inspections", id: str(n, "notice_id") }];
  if (n.kind === "document_due_soon" || n.kind === "document_overdue")
    return [N("openDocuments"), "settings", { tab: "documents" }];
  if (registerTab(n.kind)) return [N("openRegisters"), "settings", { tab: "registers", register: registerTab(n.kind) }];
  if (n.kind === "monthly_report_published") return [N("openReports"), "reports", {}];
  if (str(n, "run_id")) return [N("openRun"), "checklists", { id: str(n, "run_id") }];
  return null;
}

function NoticeRow({ n, go, onRead }) {
  const [busy, setBusy] = useState(false);
  const link = noticeLink(n);
  return (
    <li className="hy-today-notice">
      <p>
        {noticeText(n)}{" "}
        {link ? (
          <GoLink go={go} to={link[1]} params={link[2]}>
            {link[0]}
          </GoLink>
        ) : null}
      </p>
      <button
        type="button"
        className="hy-btn hy-btn-sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onRead([n.id]);
          } finally {
            setBusy(false);
          }
        }}
      >
        {t("today.notifications.markRead")}
      </button>
    </li>
  );
}

const SHOWN_NAMES = 4;

function GroupCard({ group, go, onRead }) {
  const [busy, setBusy] = useState(false);
  const count = group.notices.length;
  const extra = group.names.length - SHOWN_NAMES;
  const G = (k) => `today.fixFirst.groups.${group.key}.${k}`;
  return (
    <li className={`hy-today-fix is-${TONE[group.key]}`}>
      <h3 className="hy-today-fix-title">{t(G("title"), { count })}</h3>
      <p className="hy-muted hy-small">{t(G("body"))}</p>
      {group.names.length > 0 ? (
        <ul className="hy-today-names">
          {group.names.slice(0, SHOWN_NAMES).map((name) => (
            <li key={name}>{name}</li>
          ))}
          {extra > 0 ? <li className="is-more">{t("today.fixFirst.more", { count: extra })}</li> : null}
        </ul>
      ) : null}
      <div className="hy-today-actions">
        {group.target ? (
          <button
            type="button"
            className="hy-btn hy-btn-primary hy-btn-sm"
            onClick={() => go(group.target[0], group.target[1])}
          >
            {t(G("action"))} →
          </button>
        ) : null}
        <button
          type="button"
          className="hy-btn hy-btn-sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onRead(group.notices.map((n) => n.id));
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("today.fixFirst.markRead")}
        </button>
      </div>
      <details className="hy-today-details">
        <summary>{t("today.fixFirst.details", { count })}</summary>
        <ul className="hy-list hy-today-notices">
          {group.notices.map((n) => (
            <NoticeRow key={n.id} n={n} go={go} onRead={onRead} />
          ))}
        </ul>
      </details>
    </li>
  );
}

/** Nothing is shown while there are none (or while they load / fail): the dashboard stays usable. */
export function FixFirst({ go, state, onChanged }) {
  const [error, setError] = useState(null);
  const groups = groupNotices(state?.data?.notifications ?? []);
  if (groups.length === 0) return null;
  const shown = groups.reduce((s, g) => s + g.notices.length, 0);
  const count = Math.max(shown, state?.data?.unread ?? 0);
  const onRead = async (ids) => {
    setError(null);
    try {
      await Promise.all(ids.map((id) => hygieneApi.post(`notifications/${encodeURIComponent(id)}/read`, {})));
    } catch (err) {
      setError(err);
    }
    onChanged();
  };
  return (
    <section aria-labelledby="hy-today-fixfirst" className="hy-card">
      <div className="hy-today-card-head">
        <div className="hy-today-card-titles">
          <h2 id="hy-today-fixfirst" className="hy-today-card-title">
            <PiBellLight className="hy-ico" /> {t("today.fixFirst.title")}
          </h2>
          <p className="hy-today-card-caption">
            {shown < count
              ? t("today.fixFirst.subtitleLatest", { groups: groups.length, shown, count })
              : t("today.fixFirst.subtitle", { groups: groups.length, count })}
          </p>
        </div>
      </div>
      {error ? <BlockError error={error} /> : null}
      <ul className="hy-today-fixlist">
        {groups.map((g) => (
          <GroupCard key={g.key} group={g} go={go} onRead={onRead} />
        ))}
      </ul>
    </section>
  );
}

// ----- Latest summaries ("For you") ---------------------------------------------------------------------------------

function summaryTarget(s) {
  const c = s.content;
  if (!s.href) return null;
  if (c.kind === "submission") return ["checklists", { id: c.run_id }];
  return ["reports", { from: c.day, to: c.day, ...(c.property_id ? { property_id: c.property_id } : {}) }];
}

function SummaryRow({ summary, go }) {
  const c = summary.content;
  const score = (s) => (s === null ? t("summaries.noScore") : t("summaries.score", { score: Math.round(s) }));
  let title;
  let line;
  if (c.kind === "daily") {
    const day = formatDate(new Date(`${c.day}T12:00:00Z`), { dateStyle: "medium", timeZone: "UTC" });
    title = t("summaries.dailyTitle", { title: c.title, day });
    const parts = c.no_checklists
      ? t("summaries.noChecklists")
      : c.parts.map((p) => `${p.name} ${score(p.score)}${t("summaries.partsSep")}`).join("");
    line = t("summaries.dailyLine", {
      overall: score(c.overall),
      parts,
      late: c.late,
      open: c.open_issues,
      critical: c.critical_issues,
    });
  } else {
    title = t("summaries.submissionTitle", { checklist: c.sop_name, property: c.property });
    line = t("summaries.submissionLine", {
      compliant: c.compliant,
      total: c.total,
      exceptions: c.exceptions,
      photos: c.photos,
      name: c.employee ?? "—",
      time: c.submitted_time,
    });
  }
  const target = summaryTarget(summary);
  return (
    <li className="hy-today-summary">
      <p className="hy-today-strong">{title}</p>
      <p>{line}</p>
      <p className="hy-muted hy-small">
        {t("summaries.received", { date: mediumDateTime(summary.created_at) })}
        {target ? (
          <>
            {" · "}
            <GoLink go={go} to={target[0]} params={target[1]}>
              {t("summaries.open")}
            </GoLink>
          </>
        ) : null}
      </p>
    </li>
  );
}

export function Summaries({ go, state }) {
  const summaries = state?.data?.summaries ?? [];
  if (summaries.length === 0) return null;
  return (
    <section aria-labelledby="hy-today-summaries" className="hy-card">
      <h2 id="hy-today-summaries" className="hy-today-card-title">
        {t("summaries.latest")}
      </h2>
      <p className="hy-muted hy-small">{t("today.notifications.title")}</p>
      <ul className="hy-list">
        {summaries.map((s) => (
          <SummaryRow key={s.id} summary={s} go={go} />
        ))}
      </ul>
    </section>
  );
}

// ----- More for today -----------------------------------------------------------------------------------------------

/** Performance today (GET /reports/today-performance ?property_id), with its own property choice. */
export function TodayPerformance({ go }) {
  const [propertyId, setPropertyId] = useState("");
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    hygieneApi
      .get(`reports/today-performance${qs({ property_id: propertyId })}`)
      .then((data) => live && setState({ data }))
      .catch((error) => live && setState({ error }));
    return () => {
      live = false;
    };
  }, [propertyId]);
  const data = state.data;
  return (
    <section aria-labelledby="hy-today-performance" className="hy-card">
      <div className="hy-today-card-head">
        <h2 id="hy-today-performance" className="hy-today-card-title">
          {t("todayPerformance.title")}
        </h2>
        {data && data.properties.length > 1 ? (
          <label className="hy-today-inline-field">
            <span className="hy-label">{t("todayPerformance.property")}</span>
            <select className="hy-select" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
              <option value="">{t("todayPerformance.allProperties")}</option>
              {data.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {!data ? (
        cardState(state)
      ) : (
        <>
          <dl className="hy-today-trio">
            {[
              ["total", data.total, ""],
              ["done", data.done, ""],
              ["missed", data.missed, "hy-today-bad"],
            ].map(([k, v, cls]) => (
              <div key={k}>
                <dd className={`hy-stat ${cls}`}>{v}</dd>
                <dt className="hy-muted hy-small">{t(`todayPerformance.${k}`)}</dt>
              </div>
            ))}
          </dl>
          {data.people.length === 0 ? (
            <p className="hy-muted hy-small">{t("todayPerformance.noPeople")}</p>
          ) : (
            <ol className="hy-list">
              {data.people.map((p) => (
                <li key={p.employee_id}>
                  <button type="button" className="hy-today-runrow" onClick={() => go("people", { id: p.employee_id })}>
                    <span className="hy-today-person">
                      <span className="hy-today-strong hy-today-clip hy-today-block">{p.name}</span>
                      {p.role ? <span className="hy-muted hy-small hy-today-clip hy-today-block">{p.role}</span> : null}
                    </span>
                    <span className="hy-today-grow">
                      <span className="hy-today-bar is-brand" aria-hidden="true">
                        <i style={{ width: `${p.pct}%` }} />
                      </span>
                      <span className="hy-muted hy-small">
                        {t("todayPerformance.personDone", { done: p.done, total: p.total, pct: p.pct })}
                        {p.points > 0 ? ` · ${t("todayPerformance.points", { count: p.points })}` : ""}
                      </span>
                    </span>
                    <span aria-hidden="true" className="hy-muted">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

const COUNTS = ["due", "in_progress", "submitted", "late", "missed", "not_delivered", "not_assigned"];

/** Today's checklists: the counts (due, in progress, submitted, late, missed, not delivered, not assigned) and the
 * latest submissions with their score. */
export function TodayRuns({ go, today }) {
  const total = COUNTS.reduce((s, k) => s + (today.counts[k] || 0), 0);
  return (
    <section aria-labelledby="hy-today-runs" className="hy-card">
      <div className="hy-today-card-head">
        <h2 id="hy-today-runs" className="hy-today-card-title">
          {t("todayRuns.title")}
        </h2>
        <GoLink go={go} to="checklists">
          {t("todayRuns.open")} →
        </GoLink>
      </div>
      {total > 0 ? (
        <div className="hy-today-stack-bar" aria-hidden="true">
          {COUNTS.filter((k) => today.counts[k] > 0).map((k) => (
            <span key={k} className={`is-${k}`} style={{ width: `${(today.counts[k] / total) * 100}%` }} />
          ))}
        </div>
      ) : null}
      <dl className="hy-today-counts">
        {COUNTS.map((k) => (
          <div key={k}>
            <dt className="hy-muted hy-small">
              <span className={`hy-today-dot is-${k}`} aria-hidden="true" />
              {t(`todayRuns.${k}`)}
            </dt>
            <dd className="hy-today-count">{today.counts[k]}</dd>
          </div>
        ))}
      </dl>
      {today.latest.length > 0 ? (
        <>
          <h3 className="hy-today-subtitle">{t("todayRuns.latest")}</h3>
          <ul className="hy-list">
            {today.latest.map((r) => (
              <li key={r.id} className="hy-row hy-today-wrap">
                <GoLink go={go} to="checklists" params={{ id: r.id }} className="hy-today-grow hy-today-left">
                  {t("todayRuns.latestItem", {
                    checklist: r.sop_name,
                    name: r.employee ?? t("todayRuns.nobody"),
                    time: r.submitted_at ? formatDate(r.submitted_at, { timeStyle: "short" }) : "",
                  })}
                </GoLink>
                <span className="hy-today-actions">
                  {r.score !== null && r.score !== undefined ? (
                    <Chip>{t("todayRuns.score", { score: Math.round(r.score) })}</Chip>
                  ) : null}
                  {r.has_critical ? <Chip tone="bad">{t("todayRuns.critical")}</Chip> : null}
                  {r.has_failures && !r.has_critical ? <Chip tone="warn">{t("todayRuns.flagged")}</Chip> : null}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** The exception title (exceptions-screen useExceptionTitle). */
function exceptionTitle(x) {
  if (x.item) return x.item.text?.en ?? x.item.text ?? "";
  const checklist = x.run?.sop_name ?? "";
  if (x.type === "failed_item" || x.type === "out_of_range") return checklist;
  if (x.type === "not_delivered" && x.run?.status_reason === "no_medical_certificate")
    return t("exception.runLevel.not_delivered_medical", { checklist });
  if (x.type === "not_delivered" && x.run?.status_reason === "assignee_on_leave")
    return t("exception.runLevel.not_delivered_leave", { checklist });
  return t(`exception.runLevel.${x.type}`, { checklist });
}

/** Exceptions today: open, critical, overdue corrective actions, what waits for verification, the critical list. */
export function TodayExceptions({ go, today, actions }) {
  const waiting = actions?.waiting_verification;
  return (
    <section aria-labelledby="hy-today-exceptions" className="hy-card">
      <div className="hy-today-card-head">
        <h2 id="hy-today-exceptions" className="hy-today-card-title">
          {t("todayExceptions.title")}
        </h2>
        <GoLink go={go} to="exceptions">
          {t("todayExceptions.open")} →
        </GoLink>
      </div>
      <dl className="hy-today-counts is-few">
        <div>
          <dt className="hy-muted hy-small">{t("todayExceptions.openCount")}</dt>
          <dd className="hy-today-count">{today.counts.open}</dd>
        </div>
        <div>
          <dt className="hy-muted hy-small">{t("todayExceptions.criticalCount")}</dt>
          <dd className="hy-today-count">{today.counts.critical}</dd>
        </div>
        {actions ? (
          <div>
            <dt className="hy-muted hy-small">{t("todayExceptions.overdueActions")}</dt>
            <dd className={`hy-today-count ${actions.overdue > 0 ? "hy-today-bad" : ""}`}>{actions.overdue}</dd>
          </div>
        ) : null}
        {waiting ? (
          <div>
            <dt className="hy-muted hy-small">{t("today.blocks.waitingVerification")}</dt>
            <dd className="hy-today-count">{waiting.total}</dd>
          </div>
        ) : null}
      </dl>
      {actions && (actions.overdue > 0 || actions.mine > 0 || waiting?.total > 0) ? (
        <p className="hy-today-actions">
          {actions.overdue > 0 ? (
            <GoLink go={go} to="actions" params={{ overdue: "true" }}>
              {t("todayExceptions.openOverdue")}
            </GoLink>
          ) : null}
          {actions.mine > 0 ? (
            <GoLink go={go} to="actions" params={{ owner: "me" }}>
              {t("todayExceptions.mine", { count: actions.mine })}
            </GoLink>
          ) : null}
          {waiting?.total > 0 ? (
            <GoLink go={go} to="review">
              {waiting.actions > 0 ? `${t("today.actionsToVerify", { count: waiting.actions })} · ` : ""}
              {t("today.openReview")}
            </GoLink>
          ) : null}
        </p>
      ) : null}
      {today.critical.length > 0 ? (
        <div className="hy-today-critical">
          <h3 className="hy-today-subtitle hy-today-bad">{t("todayExceptions.critical")}</h3>
          <ul className="hy-list">
            {today.critical.map((x) => (
              <li key={x.id} className="hy-small">
                <GoLink go={go} to="exceptions" params={{ id: x.id }}>
                  {exceptionTitle(x)}
                </GoLink>
                {" · "}
                {[x.run?.sop_name, x.property?.name, x.item?.answer_display].filter(Boolean).join(" · ")}
                {" · "}
                {formatDate(x.detected_at, { timeStyle: "short" })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function ScoreText({ score }) {
  return score === null || score === undefined
    ? t("reports.noScore")
    : t("reports.scoreValue", { score: Math.round(score) });
}

function ScoreBars({ label, rows }) {
  return (
    <ul aria-label={label} className="hy-list hy-today-scorebars">
      {rows.map((row) => {
        const r = row.score === null || row.score === undefined ? null : Math.round(row.score);
        return (
          <li key={row.id}>
            <div className="hy-today-group-line">
              <span>
                {row.name ?? t("reports.unnamed")}
                {row.note ? <span className="hy-muted hy-small hy-today-block">{row.note}</span> : null}
              </span>
              <b>
                <ScoreText score={row.score} />
              </b>
            </div>
            <div className="hy-today-bar is-brand" aria-hidden="true">
              <i style={{ width: `${r ?? 0}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Compliance score today (GET /reports/today): overall, per property, per department. */
export function TodayScores({ go, scores }) {
  const note = (g) => t("reports.note", { submitted: g.runs_submitted, missed: g.runs_missed });
  const many = scores.properties.length > 1;
  return (
    <section aria-labelledby="hy-today-scores" className="hy-card">
      <div className="hy-today-card-head">
        <h2 id="hy-today-scores" className="hy-today-card-title">
          {t("todayScores.title")}
        </h2>
        <GoLink go={go} to="reports">
          {t("todayScores.open")} →
        </GoLink>
      </div>
      {!scores.overall ? (
        <p className="hy-muted hy-small">{t("todayScores.none")}</p>
      ) : (
        <>
          <p className="hy-muted hy-small">{t("todayScores.overall")}</p>
          <p className="hy-stat">
            <ScoreText score={scores.overall.score} />
          </p>
          <p className="hy-muted hy-small">
            {note(scores.overall)}
            {scores.overall.runs_late > 0 ? ` · ${t("todayScores.late", { count: scores.overall.runs_late })}` : ""}
          </p>
          {many ? (
            <>
              <h3 className="hy-today-subtitle">{t("todayScores.perProperty")}</h3>
              <ScoreBars
                label={t("todayScores.perProperty")}
                rows={scores.properties.map((p) => ({ id: p.id, name: p.name, score: p.score, note: note(p) }))}
              />
            </>
          ) : null}
          {scores.departments.length > 0 ? (
            <>
              <h3 className="hy-today-subtitle">{t("todayScores.perDepartment")}</h3>
              <ScoreBars
                label={t("todayScores.perDepartment")}
                rows={scores.departments.map((d) => ({
                  id: d.id,
                  name: many && d.property ? `${d.property} · ${d.name ?? ""}` : d.name,
                  score: d.score,
                  note: note(d),
                }))}
              />
            </>
          ) : null}
          <p className="hy-muted hy-small">{t("todayScores.formula")}</p>
        </>
      )}
    </section>
  );
}
