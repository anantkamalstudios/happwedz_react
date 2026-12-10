// Data helpers of the Today cards: the card loading / error text, Priority risks rows (HygieneTrack's
// risks-card useRiskRows) and the self-audit reason words.
import React from "react";
import { hygieneError } from "../hygieneApi";
import { has, isPlanOff, mediumDay, PLAN_OFF_TEXT, t } from "./todayUtils";

/** The temperature chart shows at most 30 days (HygieneTrack's rule). */
export const CHART_MAX_DAYS = 30;

/** Loading / error text for one card (null when the data is there). */
export function cardState(state) {
  if (!state || state.loading) return <p className="hy-muted hy-small">{t("states.loading")}</p>;
  if (state.error) {
    return (
      <p className="hy-alert">
        {isPlanOff(state.error) ? PLAN_OFF_TEXT : hygieneError(state.error, t("states.errorBody"))}
      </p>
    );
  }
  return null;
}

/** Questions of the FSSAI 47-point set recorded in a daily log (opspilot-web contracts/dashboard.ts). */
const QUESTION_LOG_CATEGORY = {
  9: "cleaning", 10: "cleaning", 11: "cleaning", 14: "receiving", 18: "temperature", 21: "cleaning",
  22: "cooking", 23: "cooking", 24: "cooking", 25: "cooking", 26: "cooking", 27: "cooking", 29: "cooking",
  31: "cleaning", 33: "cleaning", 37: "pest",
};
/** Questions fixed by uploading a document (Q1 the FSSAI licence, Q8 the water test report). */
const UPLOAD_QUESTIONS = new Set([1, 8]);
const DATE_KEYS = new Set(["date", "due_on", "last", "from", "to", "tank"]);

/** HygieneTrack's fix areas (score.ts fixHref) as Hygiene sections. */
function fixTarget(area, tab) {
  switch (area) {
    case "documents":
      return ["settings", { tab: "documents" }];
    case "registers":
      return ["settings", tab ? { tab: "registers", register: tab } : { tab: "registers" }];
    case "inspections":
      return ["settings", { tab: "inspections" }];
    case "people":
      return ["people", {}];
    case "self_audit":
      return ["reports", { tab: "self-audit" }];
    default:
      return ["checklists", {}];
  }
}

/** The words of a self-audit reason (score.reasons.*). */
export function reasonText(reason) {
  if (!reason) return null;
  const key = `score.reasons.${reason.code}`;
  if (!has(key)) return t("score.reasons.unknown");
  const values = {};
  for (const [k, v] of Object.entries(reason.values ?? {})) {
    if (Array.isArray(v)) {
      values[k] = (k === "missing" ? v.map((m) => t(`score.records.${m}`)) : v).join(", ");
    } else if (DATE_KEYS.has(k) && typeof v === "string") {
      values[k] = mediumDay(v);
    } else {
      values[k] = v;
    }
  }
  return t(key, values);
}

/** The rows in order: score risks, overdue documents, notices, documents due soon. */
export function riskRows({ propertyId, summary, documents, inspections }) {
  const many = (summary?.properties.length ?? 0) > 1 && !propertyId;
  const rows = [];
  for (const p of summary?.properties ?? []) {
    if (propertyId && p.property_id !== propertyId) continue;
    for (const r of p.latest?.risks ?? []) {
      const reason = reasonText(r.reason);
      const category = QUESTION_LOG_CATEGORY[r.number];
      rows.push({
        key: `q-${p.property_id}-${r.number}`,
        chip: `Q${r.number}`,
        star: r.priority,
        tone: "bad",
        title: reason ?? r.text,
        detail: reason ? r.text : r.fix,
        action: category
          ? { label: t("dashboard.risks.recordNow"), to: "checklists", params: { log: category, property: p.property_id } }
          : (() => {
              const [to, params] = fixTarget(r.fix_area, r.fix_tab);
              return {
                label: UPLOAD_QUESTIONS.has(r.number) ? t("dashboard.risks.upload") : t("dashboard.risks.fix"),
                to,
                params,
              };
            })(),
        property: many ? p.property_name : null,
      });
    }
  }
  const docs = (documents?.items ?? []).filter(
    (d) => !propertyId || d.property_id === null || d.property_id === propertyId,
  );
  const docRow = (d) => {
    const kind = t(`fssai.kinds.${d.kind}`);
    const name = d.employee_name ? `${kind} · ${d.employee_name}` : kind;
    return {
      key: `d-${d.id}`,
      chip: d.state === "overdue" ? t("dashboard.risks.overdueChip") : t("dashboard.risks.dueSoonChip"),
      tone: d.state === "overdue" ? "bad" : "warn",
      title:
        d.state === "overdue"
          ? t("dashboard.risks.documentOverdue", { name })
          : t("dashboard.risks.documentDueSoon", { name }),
      detail: d.due_on ? t("dashboard.risks.dueOn", { date: mediumDay(d.due_on) }) : null,
      action: d.employee_id
        ? { label: t("dashboard.risks.open"), to: "people", params: { id: d.employee_id } }
        : {
            label: t("dashboard.risks.upload"),
            to: "settings",
            params: { tab: "documents", upload: d.kind, ...(d.property_id ? { property: d.property_id } : {}) },
          },
      property: !propertyId ? d.property_name : null,
    };
  };
  rows.push(...docs.filter((d) => d.state === "overdue").map(docRow));
  for (const n of inspections?.notices ?? []) {
    const open = n.progress.total - n.progress.fixed;
    if (n.status !== "open" || open <= 0) continue;
    rows.push({
      key: `n-${n.id}`,
      chip: t("dashboard.risks.noticeChip"),
      tone: n.progress.red ? "bad" : "warn",
      title: t("dashboard.risks.noticeTitle", { number: n.notice_number, open, total: n.progress.total }),
      detail:
        n.progress.days_left < 0
          ? t("dashboard.risks.noticePast")
          : t("dashboard.risks.noticeDaysLeft", { days: n.progress.days_left }),
      action: { label: t("dashboard.risks.fix"), to: "settings", params: { tab: "inspections", id: n.id } },
      property: null,
    });
  }
  rows.push(...docs.filter((d) => d.state === "due_soon").map(docRow));
  return rows;
}

