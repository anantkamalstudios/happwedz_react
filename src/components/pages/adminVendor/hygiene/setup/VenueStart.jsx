// The first question of the set-up: "What type of venue are you?". A wedding venue starts with its areas, caterers and
// decorators, and skips the kitchen and FSSAI steps. A venue with its own kitchen gets the full kitchen set-up.
import React, { useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Field, formError, useAction } from "../settings/common";
import { DEFAULT_RULES } from "../cleaning/cleaningUtil";
import { BUSINESS_TYPE, GEOFENCE_DEFAULT, defaultShifts, mobileProblem } from "./setupUtil";
import "../settings/settings.css";
import "../cleaning/cleaning.css";

export default function VenueStart({ onboarding, onVenue, onKitchen }) {
  const [type, setType] = useState(null);
  const [name, setName] = useState(onboarding?.business?.name || "");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [tried, setTried] = useState(false);
  const [run, busy, error] = useAction();

  const problems = {
    name: name.trim().length >= 2 ? null : "Enter your venue's name.",
    city: city.trim().length >= 2 ? null : "Enter the city.",
    phone: mobileProblem(phone),
  };

  const submit = (e) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    run(async () => {
      await hygieneApi.put("onboarding/business", {
        name: name.trim(),
        business_type: BUSINESS_TYPE,
        number_of_properties: onboarding?.business?.number_of_properties ?? 1,
        ...(onboarding?.needs_mobile ? { mobile: phone.trim() } : {}),
      });
      // Pressed again after a lost answer: the venue may be there already.
      const now = await hygieneApi.get("onboarding");
      const saved = now?.properties?.length
        ? now
        : await hygieneApi.post("onboarding/properties", {
            name: name.trim(),
            address: null,
            city: city.trim(),
            state: null,
            country: "India",
            time_zone: "Asia/Kolkata",
            opening_hours: null,
            shifts: defaultShifts(2),
            latitude: null,
            longitude: null,
            geofence_radius_m: GEOFENCE_DEFAULT,
            place_id: null,
          });
      await hygieneApi.put(`cleaning/properties/${encodeURIComponent(saved.properties[0].id)}/settings`, {
        ...DEFAULT_RULES,
        owner_phone: phone.trim(),
      });
      await onVenue();
    }).catch(() => {});
  };

  if (type !== "venue") {
    return (
      <div className="hy-card hy-hero">
        <h2>What type of venue are you?</h2>
        <div className="hy-clean-grid" style={{ marginTop: 12 }}>
          <button type="button" className="hy-set-menu-item" onClick={() => setType("venue")}>
            <span>
              <span className="hy-set-menu-title">Wedding venue</span>
              <span className="hy-set-menu-body">Lawn, hall or banquet. Caterers, decorators and your staff prove with photos that every area is clean again.</span>
            </span>
          </button>
          <button type="button" className="hy-set-menu-item" onClick={onKitchen}>
            <span>
              <span className="hy-set-menu-title">Venue with its own kitchen</span>
              <span className="hy-set-menu-body">Hotel, restaurant or banquet that cooks its own food. Kitchen, food licence and equipment checklists. Venue cleaning is included.</span>
            </span>
          </button>
        </div>
      </div>
    );
  }
  return (
    <form className="hy-card" onSubmit={submit} noValidate>
      <button type="button" className="hy-link hy-set-back" onClick={() => setType(null)}>‹ Back</button>
      <h2 className="hy-set-h3">Your venue</h2>
      <Alert>{formError(error)}</Alert>
      <div className="hy-set-form2">
        <Field label="Venue name" error={tried && problems.name} htmlFor="hy-vs-name">
          <input id="hy-vs-name" className="hy-input" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="City" error={tried && problems.city} htmlFor="hy-vs-city">
          <input id="hy-vs-city" className="hy-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} />
        </Field>
        <Field label="Your WhatsApp number" error={tried && problems.phone} hint="You are told here when photos wait for you or an area is not cleaned." htmlFor="hy-vs-phone">
          <input id="hy-vs-phone" className="hy-input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" />
        </Field>
      </div>
      <button type="submit" className="hy-btn hy-btn-primary" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
    </form>
  );
}
