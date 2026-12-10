// Building blocks of the Today cards: the card frame, the status chip, a link-like button and the card states.
import React from "react";
import { hygieneError } from "../hygieneApi";
import { isPlanOff, PLAN_OFF_TEXT, t } from "./todayUtils";

export function DashCard({ id, title, caption, aside, className = "", children }) {
  return (
    <section aria-labelledby={id} className={`hy-card hy-today-card ${className}`}>
      <div className="hy-today-card-head">
        <div className="hy-today-card-titles">
          <h2 id={id} className="hy-today-card-title">
            {title}
          </h2>
          {caption ? <p className="hy-today-card-caption">{caption}</p> : null}
        </div>
        {aside ? <div className="hy-today-card-aside">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

const CHIP = { good: "hy-badge-green", warn: "hy-badge-amber", bad: "hy-badge-red", info: "" };

export function Chip({ tone = "info", children }) {
  return <span className={`hy-badge ${CHIP[tone] || ""} hy-today-chip`}>{children}</span>;
}

/** A link to another Hygiene section (go(sectionId, params)). */
export function GoLink({ go, to, params, children, className = "" }) {
  return (
    <button type="button" className={`hy-link hy-today-golink ${className}`} onClick={() => go(to, params || {})}>
      {children}
    </button>
  );
}

/** "Something went wrong" with a retry, for whole blocks. */
export function BlockError({ error, onRetry }) {
  return (
    <div className="hy-alert hy-today-blockerror">
      <span>{isPlanOff(error) ? PLAN_OFF_TEXT : hygieneError(error, t("states.errorBody"))}</span>
      {onRetry ? (
        <button type="button" className="hy-btn hy-btn-sm" onClick={onRetry}>
          {t("states.retry")}
        </button>
      ) : null}
    </div>
  );
}
