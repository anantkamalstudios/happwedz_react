// Small form parts shared by the venue cleaning tabs.
import React from "react";
import { LANGUAGES } from "./cleaningUtil";

export function LanguageSelect({ id, value, onChange }) {
  return (
    <select id={id} className="hy-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(LANGUAGES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
}

/** Tick boxes for areas; one without a clean photo cannot be chosen. */
export function AreaPicker({ areas, value, onChange }) {
  return (
    <div className="hy-set-inline">
      {areas.filter((a) => a.active || value.includes(a.id)).map((a) => (
        <label key={a.id} className={`hy-set-chip ${a.photos.length ? "" : "hy-muted"}`}>
          <input
            type="checkbox"
            checked={value.includes(a.id)}
            disabled={!a.photos.length && !value.includes(a.id)}
            onChange={(e) => onChange(e.target.checked ? [...value, a.id] : value.filter((x) => x !== a.id))}
          />
          {a.name}{a.photos.length ? "" : " (add a clean photo first)"}
        </label>
      ))}
    </div>
  );
}
