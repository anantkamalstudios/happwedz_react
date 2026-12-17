import React from "react";
import { limitState } from "./momentsFormat";

/**
 * A Moments+ action that the plan limits: "Create event", "Generate code",
 * "Upload". At or over the limit the button is disabled before the vendor
 * fills a form the server would refuse, and says why, with a way to upgrade.
 *
 * @param {object}   props.quota       the /vendor/me/moments-quota response (null = unknown, allowed)
 * @param {string}   props.limitKey    "events" | "accessCodes" | "mediaFiles"
 * @param {Function} props.onClick
 * @param {Function} [props.onViewPlans]
 * @param {string}   [props.className] button classes, default the primary button
 */
export default function LimitButton({
  quota,
  limitKey,
  amount = 1,
  onClick,
  onViewPlans,
  className = "vd-btn vd-btn-primary",
  children,
  disabled = false,
}) {
  const { blocked, message } = limitState(quota, limitKey, amount);
  const reasonId = `limit-why-${limitKey}`;

  return (
    <div className="mp-limit-action">
      <span className={blocked ? "vd-disabled-why" : undefined} title={blocked ? message : undefined}>
        <button
          type="button"
          className={className}
          onClick={onClick}
          disabled={disabled || blocked}
          aria-describedby={blocked ? reasonId : undefined}
        >
          {children}
        </button>
      </span>
      {blocked && (
        <p id={reasonId} className="mp-limit-why">
          {message}{" "}
          {onViewPlans && (
            <button type="button" className="mp-link-btn" onClick={onViewPlans}>
              View plans
            </button>
          )}
        </p>
      )}
    </div>
  );
}
