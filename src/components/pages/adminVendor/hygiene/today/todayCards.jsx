// The Today dashboard cards, as in HygieneTrack (opspilot-web features/dashboard/*): the four numbers, Priority risks,
// Live inspection score, Daily completion, Today's checklists, Fridge & freezer temperature, Due and overdue,
// Licences & renewals and Latest evidence. Links to other HygieneTrack screens open the matching Hygiene section.
import React, { useMemo, useState } from "react";
import { Chip, DashCard, GoLink } from "./todayParts";
import { CHART_MAX_DAYS, cardState } from "./todayData";
import { addDays, dayStart, daysBetween, formatDate, mediumDay, shortTime, t } from "./todayUtils";

// ----- the four numbers ------------------------------------------------------------------------------------------------

const sum = (days, k) => days.reduce((s, d) => s + d[k], 0);

function Tile({ label, tone, value, note, onOpen, bar }) {
  const body = (
    <>
      <div className="hy-today-tile-body">
        <p className="hy-today-tile-label" title={label}>
          {label}
        </p>
        <p className={`hy-today-tile-value hy-today-tone-${tone}`}>{value}</p>
        {note ? <div className="hy-today-tile-note">{note}</div> : null}
        {bar !== undefined ? (
          <div className="hy-today-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(bar * 100)}%` }} />
          </div>
        ) : null}
      </div>
      {onOpen ? (
        <span className="hy-today-tile-chev" aria-hidden="true">
          ›
        </span>
      ) : null}
    </>
  );
  return onOpen ? (
    <button type="button" className="hy-today-tile is-link" onClick={onOpen}>
      {body}
    </button>
  ) : (
    <div className="hy-today-tile">{body}</div>
  );
}

export function Kpis({ go, today, period, previous, periodLabel, periodDays, actions, exceptions }) {
  const pct = (days) => {
    const due = sum(days, "due");
    return due > 0 ? Math.round((sum(days, "done") / due) * 100) : null;
  };
  const now = period ? pct(period) : null;
  const before = previous ? pct(previous) : null;
  const diff = now !== null && before !== null ? now - before : null;
  const notDelivered = today?.not_delivered ?? 0;
  const previousKey = ["1", "7", "30", "90", "180", "365"].find((k) => k === String(periodDays)) ?? "7";
  const previousLabel = t(`dashboard.kpis.previous.${previousKey}`);
  return (
    <div className="hy-today-kpis">
      {today ? (
        <Tile
          label={t("dashboard.kpis.todayTasks")}
          tone="ink"
          onOpen={() => go("checklists")}
          value={
            <>
              {today.done} <small>{t("dashboard.kpis.of", { total: today.due })}</small>
            </>
          }
          note={
            <>
              {today.missed > 0 ? <Chip tone="bad">{t("dashboard.kpis.missed", { count: today.missed })}</Chip> : null}
              {notDelivered > 0 ? (
                <Chip tone="bad">{t("dashboard.kpis.notDelivered", { count: notDelivered })}</Chip>
              ) : null}
              <span>{t("dashboard.kpis.toDo", { count: today.open })}</span>
            </>
          }
          bar={today.due > 0 ? today.done / today.due : 0}
        />
      ) : null}
      {period ? (
        <Tile
          label={t("dashboard.kpis.completion", { period: periodLabel })}
          tone="green"
          value={
            now === null ? (
              "—"
            ) : (
              <>
                {now}
                <small>%</small>
              </>
            )
          }
          note={
            diff === null
              ? t("dashboard.kpis.target")
              : diff > 0
                ? `▲ ${t("dashboard.kpis.up", { points: diff, previous: previousLabel })}`
                : diff < 0
                  ? `▼ ${t("dashboard.kpis.down", { points: -diff, previous: previousLabel })}`
                  : t("dashboard.kpis.same", { previous: previousLabel })
          }
        />
      ) : null}
      {actions ? (
        <Tile
          label={t("dashboard.kpis.actions")}
          tone="amber"
          onOpen={() => go("actions")}
          value={actions.open}
          note={
            actions.overdue > 0 ? (
              <Chip tone="bad">{t("dashboard.kpis.overdue", { count: actions.overdue })}</Chip>
            ) : (
              <Chip tone="good">{t("dashboard.kpis.noneOverdue")}</Chip>
            )
          }
        />
      ) : null}
      {exceptions ? (
        <Tile
          label={t("dashboard.kpis.exceptions")}
          tone="red"
          onOpen={() => go("exceptions")}
          value={exceptions.open}
          note={
            exceptions.critical > 0 ? (
              <Chip tone="bad">{t("dashboard.kpis.critical", { count: exceptions.critical })}</Chip>
            ) : (
              <Chip tone="good">{t("dashboard.kpis.noneCritical")}</Chip>
            )
          }
        />
      ) : null}
    </div>
  );
}

// ----- Priority risks -----------------------------------------------------------------------------------------------

const SHOWN_RISKS = 6;

export function RisksCard({ go, rows, state }) {
  const open = rows.length;
  const waiting = cardState(state);
  return (
    <DashCard
      id="hy-today-risks"
      title={t("dashboard.risks.title")}
      caption={t("dashboard.risks.caption")}
      aside={open > 0 ? <Chip tone="bad">{t("dashboard.risks.openCount", { count: open })}</Chip> : null}
    >
      {waiting && open === 0 ? (
        waiting
      ) : open === 0 ? (
        <p className="hy-today-ok">✓ {t("dashboard.risks.none")}</p>
      ) : (
        <ul className="hy-list">
          {rows.slice(0, SHOWN_RISKS).map((r) => (
            <li key={r.key} className="hy-row hy-today-risk">
              <Chip tone={r.tone}>
                {r.chip}
                {r.star ? " ★" : ""}
              </Chip>
              <div className="hy-today-grow">
                <p className="hy-today-strong">{r.title}</p>
                {r.detail || r.property ? (
                  <p className="hy-muted hy-small">{[r.property, r.detail].filter(Boolean).join(" · ")}</p>
                ) : null}
              </div>
              <button
                type="button"
                className="hy-btn hy-btn-primary hy-btn-sm"
                onClick={() => go(r.action.to, r.action.params)}
              >
                {r.action.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open > SHOWN_RISKS ? (
        <GoLink go={go} to="reports" params={{ tab: "self-audit" }}>
          {t("dashboard.risks.more", { count: open - SHOWN_RISKS })} →
        </GoLink>
      ) : null}
    </DashCard>
  );
}

// ----- Live inspection score ----------------------------------------------------------------------------------------

function Ring({ scaled, total, bad }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((scaled / total) * 100))) : 0;
  return (
    <div
      role="img"
      aria-label={t("dashboard.score.ringLabel", { scaled: Math.round(scaled), total })}
      className="hy-today-ring"
      style={{
        background: `conic-gradient(${bad ? "var(--hy-red)" : "var(--hy-green)"} ${pct}%, var(--hy-bg) 0)`,
      }}
    >
      <div className="hy-today-ring-inner" aria-hidden="true">
        <strong>{Math.round(scaled)}</strong>
        <small>{t("dashboard.score.ofTotal", { total })}</small>
      </div>
    </div>
  );
}

export function ScoreCard({ go, state, propertyId }) {
  const properties = state?.data?.properties ?? [];
  const list = propertyId ? properties.filter((p) => p.property_id === propertyId) : properties;
  const shown = list.find((p) => p.latest) ?? list[0] ?? null;
  const latest = shown?.latest ?? null;
  const others = propertyId ? [] : properties.filter((p) => p !== shown);
  const waiting = cardState(state);
  return (
    <DashCard
      id="hy-today-score"
      title={t("dashboard.score.title")}
      caption={
        shown && properties.length > 1
          ? `${t("dashboard.score.caption")} · ${shown.property_name}`
          : t("dashboard.score.caption")
      }
    >
      {waiting ? (
        waiting
      ) : !latest ? (
        <div className="hy-today-stack">
          <p className="hy-muted hy-small">
            {shown?.in_progress_id ? t("dashboard.score.inProgress") : t("dashboard.score.none")}
          </p>
          <div>
            <button
              type="button"
              className="hy-btn hy-btn-primary hy-btn-sm"
              onClick={() => go("reports", { tab: "self-audit" })}
            >
              {shown?.in_progress_id ? t("dashboard.score.continue") : t("dashboard.score.start")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="hy-today-score-top">
            <Ring scaled={latest.scaled} total={latest.set_total} bad={latest.non_compliance} />
            <div className="hy-today-grow">
              <p className={`hy-today-grade ${latest.non_compliance ? "is-bad" : ""}`}>
                {latest.non_compliance || !latest.grade ? t("dashboard.score.noGrade") : latest.grade}
              </p>
              <p className="hy-today-strong">{latest.label}</p>
              <p className="hy-muted hy-small">
                {latest.non_compliance
                  ? t("dashboard.score.nonComplianceNote")
                  : t("dashboard.score.auditOn", { date: formatDate(latest.created_at, { dateStyle: "medium" }) })}
              </p>
            </div>
          </div>
          {latest.groups?.length > 0 ? (
            <ul className="hy-list hy-today-groups">
              {latest.groups.map((g) => {
                const pct = g.applicable > 0 ? Math.round((g.earned / g.applicable) * 100) : 0;
                return (
                  <li
                    key={g.key}
                    title={t("dashboard.score.groupTitle", { earned: g.earned, applicable: g.applicable })}
                  >
                    <div className="hy-today-group-line">
                      <span className="hy-muted">{g.name}</span>
                      <b>{t("dashboard.score.groupPoints", { earned: g.earned, applicable: g.applicable })}</b>
                    </div>
                    <div className="hy-today-bar is-blue" aria-hidden="true">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <GoLink go={go} to="reports" params={{ tab: "self-audit" }}>
            {t("dashboard.score.open")} →
          </GoLink>
        </>
      )}
      {!waiting && others.length > 0 ? (
        <ul className="hy-list hy-today-others">
          {others.map((p) => (
            <li key={p.property_id}>
              <span className="hy-muted">{p.property_name}</span>
              <b>
                {p.latest
                  ? `${t("dashboard.score.ofScore", { scaled: Math.round(p.latest.scaled), total: p.latest.set_total })} · ${
                      p.latest.non_compliance || !p.latest.grade ? p.latest.label : p.latest.grade
                    }`
                  : t("dashboard.score.noAudit")}
              </b>
            </li>
          ))}
        </ul>
      ) : null}
    </DashCard>
  );
}

// ----- Daily completion ---------------------------------------------------------------------------------------------

/** 95 %+ good, 75–94 % partial, under 75 % missed; open checklists are left out until done or missed. */
function dayState(d) {
  const closed = d.due - d.open;
  if (closed <= 0) return "none";
  const pct = d.done / closed;
  return pct >= 0.95 ? "good" : pct >= 0.75 ? "partial" : "missed";
}

const dayText = (d) => formatDate(dayStart(d), { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function CompletionCard({ state, periodLabel }) {
  const days = state?.data?.days ?? [];
  const label = (d) => {
    const s = dayState(d);
    return s === "none"
      ? d.due > 0
        ? t("dashboard.completion.cellOpen", { day: dayText(d.day), due: d.due })
        : t("dashboard.completion.cellNone", { day: dayText(d.day) })
      : t("dashboard.completion.cell", {
          day: dayText(d.day),
          done: d.done,
          due: d.due,
          pct: Math.round((d.done / (d.due - d.open)) * 100),
          state: t(`dashboard.completion.states.${s}`),
        });
  };
  const big = days.length <= 31;
  const first = days[0] ? dayStart(days[0].day).getDay() : 0;
  const nothingDue = days.every((d) => d.due === 0);
  const strip = days.length > 0 && days.length <= 14;
  const pctOf = (d) => (d.due - d.open > 0 ? Math.round((d.done / (d.due - d.open)) * 100) : null);
  const waiting = days.length === 0 ? cardState(state) : null;
  return (
    <DashCard
      id="hy-today-completion"
      title={t("dashboard.completion.title")}
      caption={t("dashboard.completion.caption", { period: periodLabel })}
    >
      {waiting || (
        <>
          {strip ? (
            <ul aria-label={t("dashboard.completion.gridLabel")} className="hy-today-strip">
              {days.slice(-14).map((d) => {
                const pct = pctOf(d);
                return (
                  <li key={d.day} title={label(d)} aria-label={label(d)}>
                    <span className={`hy-today-sq is-${dayState(d)}`} aria-hidden="true" />
                    <span className="hy-today-strip-day" aria-hidden="true">
                      {formatDate(dayStart(d.day), { weekday: "short" })}
                    </span>
                    <b aria-hidden="true">{pct === null ? formatDate(dayStart(d.day), { day: "numeric" }) : `${pct}%`}</b>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="hy-today-heat-wrap">
              <ul
                aria-label={t("dashboard.completion.gridLabel")}
                className={`hy-today-heat ${big ? "is-big" : ""}`}
              >
                {Array.from({ length: first }, (_, i) => (
                  <li key={`blank-${i}`} aria-hidden="true" />
                ))}
                {days.map((d) => (
                  <li key={d.day} title={label(d)} aria-label={label(d)} className={`hy-today-sq is-${dayState(d)}`} />
                ))}
              </ul>
            </div>
          )}
          <ul className="hy-today-legend">
            {["good", "partial", "missed", "none"].map((s) => (
              <li key={s}>
                <i className={`hy-today-sq is-${s}`} aria-hidden="true" />
                {t(`dashboard.completion.legend.${s}`)}
              </li>
            ))}
          </ul>
          {nothingDue ? <p className="hy-muted hy-small">{t("dashboard.completion.nothingDue")}</p> : null}
          <details className="hy-today-details">
            <summary>{t("dashboard.completion.viewTable")}</summary>
            <div className="hy-today-table-wrap">
              <table className="hy-today-table">
                <thead>
                  <tr>
                    <th scope="col">{t("dashboard.completion.table.day")}</th>
                    <th scope="col">{t("dashboard.completion.table.done")}</th>
                    <th scope="col">{t("dashboard.completion.table.missed")}</th>
                    <th scope="col">{t("dashboard.completion.table.state")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...days]
                    .reverse()
                    .slice(0, 60)
                    .map((d) => {
                      const s = dayState(d);
                      return (
                        <tr key={d.day}>
                          <td>{dayText(d.day)}</td>
                          <td>{d.due > 0 ? t("dashboard.completion.table.doneOf", { done: d.done, due: d.due }) : "—"}</td>
                          <td>{d.due > 0 ? d.missed : "—"}</td>
                          <td>
                            {s === "none"
                              ? d.due > 0
                                ? t("dashboard.completion.states.open")
                                : t("dashboard.completion.states.none")
                              : `${Math.round((d.done / (d.due - d.open)) * 100)} % · ${t(`dashboard.completion.states.${s}`)}`}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </DashCard>
  );
}

// ----- Today (Overdue / Due next / Done) ----------------------------------------------------------------------------

function tabOf(r, now = new Date()) {
  if (r.status === "late" || r.status === "missed") return "overdue";
  if (r.status === "not_delivered") return new Date(r.deadline_at) <= now ? "overdue" : "next";
  if (r.status === "scheduled" || r.status === "sent" || r.status === "in_progress") return "next";
  if (r.status === "submitted" || r.status === "verified") return "done";
  return null;
}

export function TodayCard({ go, runs, state }) {
  const byTab = { overdue: [], next: [], done: [] };
  for (const r of runs) {
    const tab = tabOf(r);
    if (tab) byTab[tab].push(r);
  }
  byTab.next.sort((a, b) => a.deadline_at.localeCompare(b.deadline_at));
  byTab.overdue.sort((a, b) => a.deadline_at.localeCompare(b.deadline_at));
  const [chosen, setChosen] = useState(null);
  const tab = chosen ?? (byTab.overdue.length > 0 ? "overdue" : "next");
  const list = byTab[tab];
  const total = byTab.overdue.length + byTab.next.length + byTab.done.length;
  const waiting = runs.length === 0 ? cardState(state) : null;
  return (
    <DashCard
      id="hy-today-today"
      title={t("dashboard.today.title")}
      caption={
        total > 0
          ? t("dashboard.today.caption", { done: byTab.done.length, total, overdue: byTab.overdue.length })
          : null
      }
      aside={
        <GoLink go={go} to="checklists">
          {t("dashboard.today.all")} →
        </GoLink>
      }
    >
      <div role="group" aria-label={t("dashboard.today.tabsLabel")} className="hy-today-pills">
        {["overdue", "next", "done"].map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            className={`hy-today-pill ${tab === k ? "is-on" : ""}`}
            onClick={() => setChosen(k)}
          >
            {t(`dashboard.today.tabs.${k}`, { count: byTab[k].length })}
          </button>
        ))}
      </div>
      {waiting ||
        (total === 0 ? (
          <p className="hy-muted hy-small">{t("dashboard.today.nothingToday")}</p>
        ) : list.length === 0 ? (
          <p className="hy-muted hy-small">{t(`dashboard.today.empty.${tab}`)}</p>
        ) : (
          <ul className="hy-list hy-today-runs">
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" className="hy-today-runrow" onClick={() => go("checklists", { id: r.id })}>
                  {tab === "overdue" || r.status === "not_delivered" ? (
                    <Chip tone="bad">
                      ✕{" "}
                      {r.status === "missed"
                        ? t("dashboard.today.missed")
                        : r.status === "not_delivered"
                          ? t("dashboard.today.notDelivered")
                          : t("dashboard.today.overdue")}
                    </Chip>
                  ) : null}
                  {tab === "done" ? <Chip tone="good">✓ {t("dashboard.today.done")}</Chip> : null}
                  <span className="hy-today-grow hy-today-clip">
                    <span className="hy-today-strong hy-today-clip">{r.sop_name}</span>
                    <span className="hy-muted hy-small hy-today-clip">
                      {[r.employee_name ?? t("dashboard.today.nobody"), r.property_name].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="hy-muted hy-small hy-today-nowrap">
                    {t("dashboard.today.dueAt", { time: shortTime(r.deadline_at, r.property_time_zone) })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </DashCard>
  );
}

// ----- Fridge & freezer temperature ---------------------------------------------------------------------------------

const W = 640;
const H = 230;
const L = 40;
const R = 12;
const T = 14;
const B = 28;
const DAY = 86400000;
const startOf = (d) => dayStart(d).getTime();

function TempChart({ device, from, to }) {
  const [hover, setHover] = useState(null);
  const pts = useMemo(
    () =>
      device.readings
        .map((r) => ({ ...r, time: new Date(r.at).getTime() }))
        .filter((r) => r.time >= startOf(from))
        .sort((a, b) => a.time - b.time),
    [device.readings, from],
  );
  const t0 = startOf(from);
  const t1 = startOf(to) + DAY;
  const all = [...pts.map((p) => p.value), device.limit];
  const lo = Math.floor(Math.min(...all) - 1);
  const hi = Math.ceil(Math.max(...all) + 1);
  const X = (time) => L + ((time - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const Y = (v) => T + ((hi - v) / Math.max(1, hi - lo)) * (H - T - B);
  const step = Math.max(1, Math.round((hi - lo) / 5));
  const ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  const days = Math.round((t1 - t0) / DAY);
  const labels = Math.min(days, 7);
  const dayTicks = Array.from({ length: labels }, (_, k) => {
    const offset = labels > 1 ? Math.round((k * (days - 1)) / (labels - 1)) : 0;
    return t0 + offset * DAY + DAY / 2;
  });
  const path = pts.map((p, i) => `${i ? "L" : "M"}${X(p.time).toFixed(1)},${Y(p.value).toFixed(1)}`).join("");
  const last = pts[pts.length - 1];
  const shown = hover === null ? null : pts[hover] ?? null;
  const onMove = (e) => {
    const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!box || pts.length === 0) return;
    const sx = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(X(p.time) - sx) < Math.abs(X(pts[best].time) - sx)) best = i;
    });
    setHover(best);
  };
  return (
    <div className="hy-today-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("dashboard.temperature.chart", { device: device.name })}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke="#e7e8ee" />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="#6b7080">
              {`${v}°`}
            </text>
          </g>
        ))}
        {dayTicks.map((time) => (
          <text key={time} x={X(time)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7080">
            {formatDate(new Date(time), { day: "numeric", month: "short" })}
          </text>
        ))}
        <line
          x1={L}
          x2={W - R}
          y1={Y(device.limit)}
          y2={Y(device.limit)}
          strokeWidth={2}
          strokeDasharray="5 4"
          stroke="#c62828"
        />
        <text x={W - R} y={Y(device.limit) - 6} textAnchor="end" fontSize="11" fill="#6b7080">
          {t("dashboard.temperature.limitValue", { limit: device.limit })}
        </text>
        {pts.length > 0 ? (
          <path d={path} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" stroke="#2563eb" />
        ) : null}
        {pts
          .filter((p) => p.above_limit)
          .map((p) => (
            <circle key={`${p.run_id}-${p.at}`} cx={X(p.time)} cy={Y(p.value)} r={5} strokeWidth={2} fill="#c62828" stroke="#fff" />
          ))}
        {last ? (
          <>
            <circle cx={X(last.time)} cy={Y(last.value)} r={4.5} strokeWidth={2} fill="#2563eb" stroke="#fff" />
            <text
              x={X(last.time) - 8}
              y={
                Math.abs(Y(last.value) - Y(device.limit)) < 18 && Y(last.value) >= Y(device.limit)
                  ? Y(last.value) + 18
                  : Y(last.value) - 10
              }
              textAnchor="end"
              fontSize="12"
              fontWeight="700"
              fill="#1f2330"
            >
              {t("dashboard.temperature.value", { value: last.value })}
            </text>
          </>
        ) : null}
        {shown ? (
          <>
            <line x1={X(shown.time)} x2={X(shown.time)} y1={T} y2={H - B} stroke="#6b7080" />
            <circle cx={X(shown.time)} cy={Y(shown.value)} r={5} strokeWidth={2} fill="#2563eb" stroke="#fff" />
          </>
        ) : null}
        <rect
          x={L}
          y={T}
          width={W - L - R}
          height={H - T - B}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>
      {shown ? (
        <div
          role="status"
          className="hy-today-tip"
          style={{ left: `${Math.min(70, Math.max(2, (X(shown.time) / W) * 100 - 10))}%` }}
        >
          <b>{t("dashboard.temperature.value", { value: shown.value })}</b>
          <br />
          {formatDate(new Date(shown.time), {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })}
          <br />
          {shown.above_limit
            ? t("dashboard.temperature.statusAbove", { limit: device.limit })
            : t("dashboard.temperature.statusOk")}
        </div>
      ) : null}
      {pts.length === 0 ? <p className="hy-today-chart-empty">{t("dashboard.temperature.noReadings")}</p> : null}
    </div>
  );
}

export function TemperatureCard({ state, periodDays }) {
  const data = state?.data;
  const devices = data?.devices ?? [];
  const [chosen, setChosen] = useState(null);
  const device = devices.find((d) => d.id === chosen) ?? devices[0] ?? null;
  const days = Math.min(Math.max(1, periodDays), CHART_MAX_DAYS);
  const from = data ? addDays(data.to, -(days - 1)) : "";
  const rows = device
    ? [...device.readings]
        .filter((r) => new Date(r.at).getTime() >= startOf(from))
        .reverse()
        .slice(0, 45)
    : [];
  const waiting = !data ? cardState(state) : null;
  return (
    <DashCard
      id="hy-today-temperature"
      title={t("dashboard.temperature.title")}
      caption={
        device
          ? `${t("dashboard.temperature.caption", { device: device.name, frozen: String(device.frozen), days })}${
              periodDays > CHART_MAX_DAYS ? ` ${t("dashboard.temperature.longPeriod")}` : ""
            }`
          : null
      }
    >
      {waiting ||
        (!device ? (
          <p className="hy-muted hy-small">{t("dashboard.temperature.empty")}</p>
        ) : (
          <>
            {devices.length > 1 ? (
              <div role="group" aria-label={t("dashboard.temperature.devices")} className="hy-today-pills">
                {devices.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={d.id === device.id}
                    className={`hy-today-pill ${d.id === device.id ? "is-on" : ""}`}
                    onClick={() => setChosen(d.id)}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            ) : null}
            <TempChart device={device} from={from} to={data.to} />
            <ul className="hy-today-legend">
              <li>
                <i className="hy-today-key is-line" aria-hidden="true" />
                {t("dashboard.temperature.reading")}
              </li>
              <li>
                <i className="hy-today-key is-limit" aria-hidden="true" />
                {t("dashboard.temperature.limitLine")}
              </li>
              <li>
                <i className="hy-today-key is-dot" aria-hidden="true" />
                {t("dashboard.temperature.above")}
              </li>
            </ul>
            <details className="hy-today-details">
              <summary>{t("dashboard.temperature.viewTable")}</summary>
              <div className="hy-today-table-wrap">
                <table className="hy-today-table">
                  <thead>
                    <tr>
                      <th scope="col">{t("dashboard.temperature.table.time")}</th>
                      <th scope="col">{t("dashboard.temperature.table.reading")}</th>
                      <th scope="col">{t("dashboard.temperature.table.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.run_id}-${r.at}`}>
                        <td>
                          {formatDate(r.at, {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                            hourCycle: "h23",
                          })}
                        </td>
                        <td>{t("dashboard.temperature.value", { value: r.value })}</td>
                        <td className={r.above_limit ? "hy-today-bad" : ""}>
                          {r.above_limit
                            ? t("dashboard.temperature.statusAbove", { limit: device.limit })
                            : t("dashboard.temperature.statusOk")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        ))}
    </DashCard>
  );
}

// ----- Due and overdue ----------------------------------------------------------------------------------------------

const DUE_WINDOWS = ["week", "month", "quarter", "year"];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function DueCard({ state, window, onWindow }) {
  const data = state?.data;
  const now = new Date();
  const when = (item) => {
    const at = new Date(item.due_at);
    if (item.status === "overdue") return t("dashboard.due.daysOverdue", { count: Math.max(0, -daysBetween(now, at)) });
    if (dayKey(at) === dayKey(now))
      return t("dashboard.due.today", { time: formatDate(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) });
    const days = daysBetween(now, at);
    if (days < 7) return formatDate(at, { weekday: "short" });
    return t("dashboard.due.inDays", { count: days });
  };
  const waiting = !data ? cardState(state) : null;
  return (
    <DashCard id="hy-today-due" title={t("dashboard.due.title")} caption={t("dashboard.due.caption")}>
      <div role="group" aria-label={t("dashboard.due.tabsLabel")} className="hy-today-pills">
        {DUE_WINDOWS.map((w) => (
          <button
            key={w}
            type="button"
            aria-pressed={w === window}
            className={`hy-today-pill ${w === window ? "is-on" : ""}`}
            onClick={() => onWindow(w)}
          >
            {t(`dashboard.due.tabs.${w}`)}
          </button>
        ))}
      </div>
      {waiting ||
        (data.items.length === 0 ? (
          <p className="hy-muted hy-small">{t("dashboard.due.empty")}</p>
        ) : (
          <ul className="hy-list">
            {data.items.map((item) => (
              <li key={item.schedule_id} className="hy-row">
                {item.status === "overdue" ? (
                  <Chip tone="bad">{t("dashboard.due.overdue")}</Chip>
                ) : (
                  <Chip tone="info">{t("dashboard.due.due")}</Chip>
                )}
                <span className="hy-today-grow">
                  {item.sop_name}
                  {item.assignee_name ? <small className="hy-muted hy-today-block">{item.assignee_name}</small> : null}
                </span>
                <b className="hy-today-nowrap">{when(item)}</b>
              </li>
            ))}
          </ul>
        ))}
    </DashCard>
  );
}

// ----- Licences, certificates and renewals; Latest evidence ---------------------------------------------------------

export function RenewalsCard({ go, documents, summary, propertyId }) {
  const rows = [];
  for (const d of documents?.data?.documents?.filter((x) => x.current) ?? []) {
    const left = d.status.days_left;
    rows.push({
      key: d.id,
      tone:
        d.status.state === "overdue" ? "bad" : d.status.state === "due_soon" ? "warn" : d.status.perpetual ? "info" : "good",
      chip:
        d.status.state === "overdue"
          ? t("dashboard.renewals.overdue")
          : d.status.state === "due_soon"
            ? t("dashboard.renewals.soon")
            : d.status.perpetual
              ? t("dashboard.renewals.info")
              : t("dashboard.renewals.ok"),
      name: t(`fssai.kinds.${d.kind}`),
      sub: d.status.perpetual
        ? t("fssai.perpetual")
        : d.status.due_on
          ? t("dashboard.renewals.dueOn", { date: mediumDay(d.status.due_on) })
          : d.number,
      right:
        left === null
          ? "—"
          : left < 0
            ? t("dashboard.renewals.daysLate", { count: -left })
            : t("dashboard.renewals.daysLeft", { count: left }),
      to: ["settings", { tab: "documents", property: documents.data.property.id }],
    });
  }
  for (const d of summary?.data?.items ?? []) {
    if (!d.employee_id || (propertyId && d.property_id && d.property_id !== propertyId)) continue;
    rows.push({
      key: d.id,
      tone: d.state === "overdue" ? "bad" : "warn",
      chip: d.state === "overdue" ? t("dashboard.renewals.overdue") : t("dashboard.renewals.soon"),
      name: t(`fssai.kinds.${d.kind}`),
      sub: d.employee_name,
      right: d.due_on ? mediumDay(d.due_on) : "—",
      to: ["people", { id: d.employee_id }],
    });
  }
  const order = { bad: 0, warn: 1, good: 2, info: 3 };
  rows.sort((a, b) => order[a.tone] - order[b.tone]);
  const waiting = documents?.loading || summary?.loading ? cardState({ loading: true }) : null;
  const failed = documents?.error ? cardState(documents) : null;
  return (
    <DashCard id="hy-today-renewals" title={t("dashboard.renewals.title")} caption={t("dashboard.renewals.caption")}>
      {waiting ||
        (rows.length === 0 ? (
          <div className="hy-today-stack">
            {failed || (
              <p className="hy-muted hy-small">
                {documents?.data ? t("dashboard.renewals.none") : t("dashboard.renewals.chooseProperty")}
              </p>
            )}
            <GoLink go={go} to="settings" params={{ tab: "documents" }}>
              {t("dashboard.renewals.open")} →
            </GoLink>
          </div>
        ) : (
          <ul className="hy-list">
            {rows.map((r) => (
              <li key={r.key}>
                <button type="button" className="hy-today-runrow" onClick={() => go(r.to[0], r.to[1])}>
                  <Chip tone={r.tone}>{r.chip}</Chip>
                  <span className="hy-today-grow hy-today-clip">
                    <span className="hy-today-clip hy-today-block">{r.name}</span>
                    {r.sub ? <span className="hy-muted hy-small hy-today-clip hy-today-block">{r.sub}</span> : null}
                  </span>
                  <span className={`hy-today-nowrap ${r.tone === "bad" ? "hy-today-bad" : "hy-today-strong"}`}>
                    {r.right}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </DashCard>
  );
}

export function EvidenceCard({ go, state, propertyName }) {
  const latest = state?.data?.latest ?? [];
  const rows = latest.filter((r) => !propertyName || r.property === propertyName);
  const waiting = !state?.data ? cardState(state) : null;
  return (
    <DashCard
      id="hy-today-evidence"
      title={t("dashboard.evidence.title")}
      caption={t("dashboard.evidence.caption")}
      aside={
        <GoLink go={go} to="checklists">
          {t("dashboard.evidence.all")} →
        </GoLink>
      }
    >
      {waiting ||
        (rows.length === 0 ? (
          <p className="hy-muted hy-small">{t("dashboard.evidence.none")}</p>
        ) : (
          <ul className="hy-list">
            {rows.map((r) => (
              <li key={r.id}>
                <button type="button" className="hy-today-runrow" onClick={() => go("checklists", { id: r.id })}>
                  <span className="hy-today-cam" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} width="18" height="18">
                      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                      <circle cx="12" cy="13" r="3.5" />
                    </svg>
                  </span>
                  <span className="hy-today-grow hy-today-clip">
                    <b className="hy-today-clip hy-today-block">{r.sop_name}</b>
                    <span className="hy-muted hy-small hy-today-clip hy-today-block">
                      {[r.employee, r.submitted_at ? shortTime(r.submitted_at) : null, r.property]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {r.has_critical ? (
                    <Chip tone="bad">✕ {t("dashboard.evidence.critical")}</Chip>
                  ) : r.has_failures ? (
                    <Chip tone="warn">! {t("dashboard.evidence.failed")}</Chip>
                  ) : (
                    <Chip tone="good">✓ {t("dashboard.evidence.passed")}</Chip>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </DashCard>
  );
}
