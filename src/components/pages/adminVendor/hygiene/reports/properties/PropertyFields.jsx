// The venue (HygieneTrack "property") fields, shared by "Add a venue" and the
// Details tab: Name*, Business type*, Address, City, State, Country* (default
// India), Time zone* (default Asia/Kolkata), Opening hours. Mirrors HygieneTrack's
// property-fields and the API's propertyCreateSchema / propertyPatchSchema.
import React, { useMemo } from "react";
import { Field } from "../../settings/common";

export const BUSINESS_TYPES = [
  ["hotel", "Hotel"],
  ["resort", "Resort"],
  ["restaurant", "Restaurant"],
  ["cafe", "Café"],
  ["bar_pub_club", "Bar / Pub / Club"],
  ["cloud_kitchen", "Cloud Kitchen"],
  ["banquet_event_venue", "Banquet / Event Venue"],
  ["other_hospitality", "Other Hospitality"],
  ["qsr", "Quick Service Restaurant (QSR)"],
  ["canteen_food_court", "Canteen / Food Court"],
  ["clinic", "Clinic"],
  ["institution_kitchen", "Hospital / School Kitchen"],
  ["kiosk", "Thela / Kiosk"],
  ["event_caterer", "Event Caterer"],
];
export const businessTypeLabel = (k) => (BUSINESS_TYPES.find(([v]) => v === k) || [k, k])[1];

export const OUTLET_TYPES = [
  ["restaurant", "Restaurant"],
  ["bar", "Bar"],
  ["cafe", "Café"],
  ["banquet", "Banquet"],
  ["other", "Other"],
];
export const outletTypeLabel = (k) => (OUTLET_TYPES.find(([v]) => v === k) || [k, k])[1];

/** Standard departments (HygieneTrack DEPARTMENT_KEYS) and their names. */
export const DEPARTMENT_KEYS = [
  ["kitchen_food_safety", "Kitchen / Food Safety"],
  ["fb_service", "F&B Service"],
  ["housekeeping", "Housekeeping"],
  ["front_office", "Front Office"],
  ["engineering", "Engineering"],
  ["stores_purchase", "Stores / Purchase"],
  ["security_safety", "Security / Safety"],
  ["banquets_pool_gym", "Banquets / Pool / Gym"],
];
export const departmentKeyLabel = (k) => (DEPARTMENT_KEYS.find(([v]) => v === k) || [k, k])[1];

/** Geo-fence radius limits (as the API). */
export const GEOFENCE = { min: 25, max: 2000, default: 150 };

export const REQUIRED = "This field is required.";

export const emptyProperty = {
  name: "",
  business_type: "banquet_event_venue",
  address: "",
  city: "",
  state: "",
  country: "India",
  time_zone: "Asia/Kolkata",
  opening_hours: "",
};

export function toInput(v) {
  return {
    name: v.name,
    business_type: v.business_type,
    address: v.address.trim() || null,
    city: v.city.trim() || null,
    state: v.state.trim() || null,
    country: v.country,
    time_zone: v.time_zone,
    opening_hours: v.opening_hours.trim() || null,
  };
}

/** The same required fields as the API (name, business type, country). */
export function propertyProblems(v) {
  const out = {};
  if (!v.name.trim()) out.name = REQUIRED;
  if (!v.business_type) out.business_type = REQUIRED;
  if (!v.country.trim()) out.country = REQUIRED;
  return out;
}

function timeZones(current) {
  let zones = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = [];
  }
  return [...new Set(["Asia/Kolkata", current, ...zones])].filter(Boolean).sort();
}

export function PropertyFields({ idPrefix, value, onChange, errors }) {
  const zones = useMemo(() => timeZones(value.time_zone), [value.time_zone]);
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const id = (k) => `${idPrefix}-${k}`;
  return (
    <div className="hy-set-form2">
      <div className="hy-set-span">
        <Field label="Venue name" htmlFor={id("name")} error={errors.name}>
          <input id={id("name")} className="hy-input" maxLength={120} value={value.name} onChange={set("name")} />
        </Field>
      </div>
      <div className="hy-set-span">
        <Field
          label="Business type"
          htmlFor={id("type")}
          hint="It pre-fills the departments and shifts of a new venue."
          error={errors.business_type}
        >
          <select id={id("type")} className="hy-select" value={value.business_type} onChange={set("business_type")}>
            <option value="" disabled>Choose a business type</option>
            {BUSINESS_TYPES.map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </Field>
      </div>
      <div className="hy-set-span">
        <Field label="Address" htmlFor={id("address")} error={errors.address}>
          <input id={id("address")} className="hy-input" autoComplete="street-address" maxLength={300} value={value.address} onChange={set("address")} />
        </Field>
      </div>
      <Field label="City" htmlFor={id("city")} error={errors.city}>
        <input id={id("city")} className="hy-input" maxLength={100} value={value.city} onChange={set("city")} />
      </Field>
      <Field label="State" htmlFor={id("state")} error={errors.state}>
        <input id={id("state")} className="hy-input" maxLength={100} value={value.state} onChange={set("state")} />
      </Field>
      <Field label="Country" htmlFor={id("country")} error={errors.country}>
        <input id={id("country")} className="hy-input" autoComplete="country-name" maxLength={100} value={value.country} onChange={set("country")} />
      </Field>
      <Field label="Time zone" htmlFor={id("time-zone")} error={errors.time_zone}>
        <select id={id("time-zone")} className="hy-select" value={value.time_zone} onChange={set("time_zone")}>
          {zones.map((z) => (
            <option key={z} value={z}>{z}</option>
          ))}
        </select>
      </Field>
      <div className="hy-set-span">
        <Field label="Opening hours" htmlFor={id("opening-hours")} hint="Optional, e.g. 07:00–23:00." error={errors.opening_hours}>
          <input id={id("opening-hours")} className="hy-input" maxLength={200} value={value.opening_hours} onChange={set("opening_hours")} />
        </Field>
      </div>
    </div>
  );
}
