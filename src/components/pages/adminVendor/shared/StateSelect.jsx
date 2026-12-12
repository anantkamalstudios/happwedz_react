import React from "react";
import { INDIAN_STATES, normaliseState } from "../../../../utils/vendorValidation";

/**
 * Indian state / UT dropdown. A saved value is shown in its proper spelling
 * ("maharashtra" → "Maharashtra"). A saved value that is not a state stays
 * selectable, so opening the form never silently erases it.
 */
const StateSelect = ({ id, value, onChange, className = "form-select fs-14", invalid, describedBy, required }) => {
  const current = normaliseState(value);
  const unknown = current && !INDIAN_STATES.includes(current);
  return (
    <select
      id={id}
      className={`${className}${invalid ? " is-invalid" : ""}`}
      value={current}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      aria-required={required || undefined}
    >
      <option value="">Select state</option>
      {unknown && <option value={current}>{current}</option>}
      {INDIAN_STATES.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
};

export default StateSelect;
