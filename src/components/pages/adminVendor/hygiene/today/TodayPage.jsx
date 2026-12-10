// Hygiene → Today: HygieneTrack's dashboard (opspilot-web features/today/today-frame.tsx) for the venue owner, built
// inside HappyWedz. A greeting with the date and venue, the property and period filters (HygieneTrack's top bar),
// "Fix These First", the four numbers, Priority risks and the live inspection score (food businesses), Daily
// completion and Today's checklists, fridge & freezer temperatures and Due and overdue, licences & renewals and the
// latest evidence, the latest summaries, and "More For Today" (performance, checklist counts and latest submissions,
// exceptions and what waits for verification, today's compliance score). Each card loads on its own: one failing call
// does not stop the others. Billing (HygieneTrack's plan card) and the set-up reminder are HappyWedz's, so not here.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import hygieneApi from "../hygieneApi";
import {
  CompletionCard,
  DueCard,
  EvidenceCard,
  Kpis,
  RenewalsCard,
  RisksCard,
  ScoreCard,
  TemperatureCard,
  TodayCard,
} from "./todayCards";
import { CHART_MAX_DAYS, riskRows } from "./todayData";
import { FixFirst, Summaries, TodayExceptions, TodayPerformance, TodayRuns, TodayScores } from "./todayMore";
import { BlockError } from "./todayParts";
import { PLAN_OFF_TEXT, addDays, formatDate, isPlanOff, loadAll, localToday, qs, t } from "./todayUtils";
import "./today.css";

const PERIODS = [1, 7, 30, 90, 180, 365];
const DEFAULT_PERIOD = 7;
const LOADING = { loading: true };

const greetingKey = (hour) => (hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening");

/** { data } | { error } | { loading } for each call of a group, reloaded when `deps` change. */
function useGroup(makeLoaders, deps, enabled = true) {
  const [state, setState] = useState({});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setState({});
      return undefined;
    }
    let live = true;
    const loaders = makeLoaders();
    // Keep the last data while reloading (HygieneTrack keeps the previous data on a filter change).
    setState((s) => {
      const next = {};
      for (const k of Object.keys(loaders)) next[k] = s[k]?.data ? { ...s[k], loading: true } : LOADING;
      return next;
    });
    loadAll(loaders).then((r) => {
      if (live) setState(r);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick, enabled]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return [state, reload];
}

export default function TodayPage({ go, params }) {
  const propertyParam = params?.get("property") || "";
  const periodParam = Number(params?.get("period"));
  const period = PERIODS.includes(periodParam) ? periodParam : DEFAULT_PERIOD;
  const [dueWindow, setDueWindow] = useState("week");
  const today = localToday();

  const setFilter = (patch) => {
    const next = { property: propertyParam, period: String(period), ...patch };
    const extra = {};
    if (next.property) extra.property = next.property;
    if (next.period && next.period !== String(DEFAULT_PERIOD)) extra.period = next.period;
    go("today", extra);
  };

  // The calls that do not depend on the filters.
  const [base, reloadBase] = useGroup(
    () => ({
      visible: () => hygieneApi.get("runs?tab=due_today&page=1&page_size=1").then((d) => d?.filters?.properties ?? []),
      runsToday: () => hygieneApi.get("runs/today"),
      exceptions: () => hygieneApi.get("exceptions/today"),
      actionsToday: () => hygieneApi.get("actions/today"),
      scores: () => hygieneApi.get("reports/today"),
      summary: () => hygieneApi.get("score/summary"),
      documents: () => hygieneApi.get("fssai/summary"),
    }),
    [],
  );
  const [notices, reloadNotices] = useGroup(
    () => ({
      list: () => hygieneApi.get("notifications?unread=true&limit=200"),
      summaries: () => hygieneApi.get("notifications/summaries"),
    }),
    [],
  );

  const visible = base.visible?.data ?? null;
  // The chosen property, when the person can see it ("" = every property).
  const propertyId = visible && visible.some((p) => p.id === propertyParam) ? propertyParam : "";
  const property = visible?.find((p) => p.id === propertyId) ?? null;
  const noticeProperty = propertyId || (visible && visible.length === 1 ? visible[0].id : "");

  const span = Math.max(period, 7);
  const from = addDays(today, -(span - 1));
  const kpiFrom = addDays(today, -(period - 1));
  const [ranged, reloadRanged] = useGroup(
    () => {
      const actionQuery = (overdue) =>
        `actions${qs({ status: "not_closed", page: 1, page_size: 1, property_id: propertyId, overdue: overdue ? "true" : "" })}`;
      return {
        completion: () => hygieneApi.get(`reports/daily-completion${qs({ property_id: propertyId, from })}`),
        previous: () =>
          hygieneApi.get(
            `reports/daily-completion${qs({ property_id: propertyId, from: addDays(kpiFrom, -period), to: addDays(kpiFrom, -1) })}`,
          ),
        openActions: () => hygieneApi.get(actionQuery(false)),
        overdueActions: () => hygieneApi.get(actionQuery(true)),
        temperatures: () =>
          hygieneApi.get(
            `reports/temperatures${qs({ property_id: propertyId, from: addDays(today, -(Math.min(period, CHART_MAX_DAYS) - 1)) })}`,
          ),
      };
    },
    [propertyId, period, today],
    visible !== null || Boolean(base.visible?.error),
  );
  const [due, reloadDue] = useGroup(
    () => ({ checks: () => hygieneApi.get(`reports/due-checks${qs({ property_id: propertyId, window: dueWindow })}`) }),
    [propertyId, dueWindow],
    visible !== null || Boolean(base.visible?.error),
  );
  const [place, reloadPlace] = useGroup(
    () => ({
      inspections: () => hygieneApi.get(`fssai/properties/${encodeURIComponent(noticeProperty)}/inspections`),
      docs: () => hygieneApi.get(`fssai/properties/${encodeURIComponent(noticeProperty)}/documents`),
      score: () => hygieneApi.get(`score/properties/${encodeURIComponent(noticeProperty)}`),
    }),
    [noticeProperty],
    Boolean(noticeProperty),
  );

  const reloadAll = () => {
    reloadBase();
    reloadNotices();
    reloadRanged();
    reloadDue();
    reloadPlace();
  };

  // The summary carries each property's top 3 risks; the property in view gets its full list.
  const summaryData = base.summary?.data;
  const fullLatest = place.score?.data?.latest;
  const fullSummary = useMemo(
    () =>
      summaryData && fullLatest
        ? {
            ...summaryData,
            properties: summaryData.properties.map((p) =>
              p.property_id === noticeProperty && p.latest ? { ...p, latest: { ...p.latest, risks: fullLatest.risks } } : p,
            ),
          }
        : summaryData,
    [summaryData, fullLatest, noticeProperty],
  );
  const rows = riskRows({
    propertyId,
    summary: fullSummary,
    documents: base.documents?.data,
    inspections: place.inspections?.data,
  });
  const showFssai = summaryData?.food_business !== false;

  const allStates = [base, notices, ranged, due, place].flatMap((g) => Object.values(g));
  const planOff = allStates.some((s) => s?.error && isPlanOff(s.error));
  const allFailed =
    Object.keys(base).length > 0 && Object.values(base).every((s) => s?.error) && !planOff;

  const days = ranged.completion?.data?.days ?? [];
  const periodDays = days.slice(-period);
  const periodLabel = t(`topBar.periodNames.${period}`);
  const todayRow = days.length ? days[days.length - 1] : null;
  const runsToday = base.runsToday?.data;
  const todayRuns = (runsToday?.runs ?? []).filter((r) => !propertyId || r.property_id === propertyId);
  const openActions = ranged.openActions?.data;
  const overdueActions = ranged.overdueActions?.data;
  const actionsToday = base.actionsToday?.data;
  const exceptions = base.exceptions?.data;

  const description = [
    formatDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    property?.name ?? (visible && visible.length > 1 ? t("dashboard.allProperties") : visible?.[0]?.name),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="hy-today">
      <section className="hy-today-hero">
        <h2 className="hy-today-greeting">
          {t(`dashboard.greeting.${greetingKey(new Date().getHours())}`)}
        </h2>
        <p className="hy-today-date">{description}</p>
        <div className="hy-today-pillars">
          <p className="hy-today-hm">{t("shell.hygieneManagement", { type: t("businessType") })}</p>
          <p className="hy-muted hy-small">
            {["food", "clean", "compliance", "guest"].map((k) => t(`dashboard.hero.pillars.${k}`)).join(" · ")}
          </p>
        </div>
      </section>

      <div className="hy-today-filters" role="group" aria-label="Filters">
        <label className="hy-field">
          <span className="hy-label">{t("topBar.property")}</span>
          <select
            className="hy-select"
            value={propertyId}
            disabled={!visible || visible.length < 2}
            onChange={(e) => setFilter({ property: e.target.value })}
          >
            <option value="">{t("topBar.allProperties")}</option>
            {(visible ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="hy-field">
          <span className="hy-label">{t("topBar.period")}</span>
          <select className="hy-select" value={period} onChange={(e) => setFilter({ period: e.target.value })}>
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {t(`topBar.periods.${p}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {planOff ? <div className="hy-note hy-today-planoff">{PLAN_OFF_TEXT}. Renew or upgrade your plan to continue.</div> : null}
      {allFailed ? <BlockError error={base.runsToday.error} onRetry={reloadAll} /> : null}

      <FixFirst go={go} state={notices.list} onChanged={reloadNotices} />

      <Kpis
        go={go}
        today={todayRow}
        period={ranged.completion?.data ? periodDays : null}
        previous={ranged.previous?.data ? ranged.previous.data.days : null}
        periodLabel={periodLabel}
        periodDays={period}
        actions={
          openActions
            ? { open: openActions.total, overdue: overdueActions?.total ?? actionsToday?.overdue ?? 0 }
            : null
        }
        exceptions={exceptions ? exceptions.counts : null}
      />

      {showFssai ? (
        <div className="hy-today-pair">
          <RisksCard
            go={go}
            rows={rows}
            state={
              base.summary?.loading || base.documents?.loading
                ? LOADING
                : base.summary?.error
                  ? { error: base.summary.error }
                  : {}
            }
          />
          <ScoreCard go={go} state={base.summary} propertyId={propertyId} />
        </div>
      ) : null}

      <div className="hy-today-pair">
        <CompletionCard state={ranged.completion ?? LOADING} periodLabel={periodLabel} />
        <TodayCard go={go} runs={todayRuns} state={base.runsToday} />
      </div>

      {showFssai ? (
        <div className="hy-today-pair">
          <TemperatureCard state={ranged.temperatures ?? LOADING} periodDays={period} />
          <DueCard state={due.checks ?? LOADING} window={dueWindow} onWindow={setDueWindow} />
        </div>
      ) : null}

      <div className="hy-today-pair is-even">
        {showFssai ? (
          <RenewalsCard
            go={go}
            documents={noticeProperty ? place.docs : undefined}
            summary={base.documents}
            propertyId={propertyId}
          />
        ) : null}
        <EvidenceCard go={go} state={base.runsToday} propertyName={property?.name ?? null} />
      </div>

      <Summaries go={go} state={notices.summaries} />

      <details className="hy-today-more">
        <summary>{t("dashboard.moreToday")}</summary>
        <div className="hy-today-more-body">
          <TodayPerformance go={go} />
          {runsToday ? <TodayRuns go={go} today={runsToday} /> : null}
          {exceptions ? <TodayExceptions go={go} today={exceptions} actions={actionsToday} /> : null}
          {base.scores?.data ? <TodayScores go={go} scores={base.scores.data} /> : null}
        </div>
      </details>
    </div>
  );
}
