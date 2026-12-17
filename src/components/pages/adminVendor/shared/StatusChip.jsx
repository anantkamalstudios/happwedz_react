import React from "react";
import { statusLabel, statusTone } from "./statusTone";

/**
 * A status pill in the dashboard's four colours (see statusTone.js).
 * `label` overrides the wording; `tone` overrides the colour.
 */
export default function StatusChip({ status, label, tone, className = "" }) {
  const t = tone || statusTone(status);
  return (
    <span className={`vd-status vd-status-${t} ${className}`.trim()}>
      {label ?? statusLabel(status)}
    </span>
  );
}
