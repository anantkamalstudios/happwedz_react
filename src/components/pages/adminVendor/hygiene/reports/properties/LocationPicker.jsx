// Where the venue is: drop or drag the pin on the map, "Use current location"
// (the browser asks first), "Find the address on the map" (OpenStreetMap
// Nominatim, one search per press, as HygieneTrack does), or type the
// coordinates. The pin powers HygieneTrack's geo-fence check on WhatsApp locations.
import React, { Suspense, lazy, useState } from "react";
import { Field } from "../../settings/common";

const LocationMap = lazy(() => import("./LocationMap"));

/** A complete pin (both numbers in range) or none; anything else is a problem. */
export function pinIsValid(pin) {
  if (pin.latitude === null && pin.longitude === null) return true;
  if (pin.latitude === null || pin.longitude === null) return false;
  return (
    Number.isFinite(pin.latitude) &&
    Number.isFinite(pin.longitude) &&
    Math.abs(pin.latitude) <= 90 &&
    Math.abs(pin.longitude) <= 180
  );
}

const round6 = (n) => Math.round(n * 1e6) / 1e6;
const NOMINATIM = "https://nominatim.openstreetmap.org/search";

/** OpenStreetMap Nominatim: the first match for an address in India (null when none). */
async function findAddress(query) {
  const url = `${NOMINATIM}?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const rows = await res.json();
  const first = rows[0];
  if (!first) return null;
  return {
    latitude: round6(Number(first.lat)),
    longitude: round6(Number(first.lon)),
    place_id: first.osm_type && first.osm_id ? `osm:${first.osm_type}:${first.osm_id}` : null,
  };
}

export function LocationPicker({ idPrefix, pin, address, error, onChange }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(null);
  const [typed, setTyped] = useState({
    latitude: pin.latitude === null ? "" : String(pin.latitude),
    longitude: pin.longitude === null ? "" : String(pin.longitude),
  });
  const position = pin.latitude !== null && pin.longitude !== null && pinIsValid(pin) ? [pin.latitude, pin.longitude] : null;

  const set = (latitude, longitude, placeId = null) => {
    const next = { latitude: round6(latitude), longitude: round6(longitude), place_id: placeId };
    setTyped({ latitude: String(next.latitude), longitude: String(next.longitude) });
    onChange(next);
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setStatus({ tone: "error", text: "This browser cannot share its location. Place the pin on the map." });
      return;
    }
    setBusy("locate");
    setStatus(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(null);
        set(p.coords.latitude, p.coords.longitude);
        setStatus({ tone: "info", text: "The pin is at your current location." });
      },
      () => {
        setBusy(null);
        setStatus({ tone: "error", text: "Your location could not be found. Allow location access, or place the pin on the map." });
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const find = async () => {
    if (!address.trim()) {
      setStatus({ tone: "error", text: "Enter the address or the city first." });
      return;
    }
    setBusy("find");
    setStatus(null);
    try {
      const found = await findAddress(address);
      if (found) {
        set(found.latitude, found.longitude, found.place_id);
        setStatus({ tone: "info", text: "The pin is at the address found. Drag it to the exact place." });
      } else setStatus({ tone: "error", text: "The address was not found on the map. Place the pin by hand." });
    } catch {
      setStatus({ tone: "error", text: "The map search is not available right now. Place the pin by hand." });
    } finally {
      setBusy(null);
    }
  };

  // Typed coordinates are passed on as they are (blank = none, not a number = NaN), so the form can say what is wrong.
  const typedPin = (key, value) => {
    const next = { ...typed, [key]: value };
    setTyped(next);
    const parse = (v) => (v.trim() ? Number(v) : null);
    onChange({ latitude: parse(next.latitude), longitude: parse(next.longitude), place_id: null });
  };

  return (
    <fieldset>
      <p className="hy-muted hy-small" style={{ marginTop: 0 }}>
        Put the pin on the venue's entrance: drag it, tap the map, use your current location or find the address.
        Later it checks that locations sent on WhatsApp come from the venue.
      </p>
      <Suspense fallback={<div className="hy-rep-map" aria-hidden="true" />}>
        <LocationMap position={position} label="Map of the venue's location" onMove={(lat, lng) => set(lat, lng)} />
      </Suspense>
      <div className="hy-set-inline" style={{ margin: "10px 0" }}>
        <button type="button" className="hy-btn hy-btn-sm" disabled={busy === "locate"} onClick={locate}>
          {busy === "locate" ? "Finding you…" : "Use current location"}
        </button>
        <button type="button" className="hy-btn hy-btn-sm" disabled={busy === "find"} onClick={find}>
          {busy === "find" ? "Searching…" : "Find the address on the map"}
        </button>
        {position ? (
          <button
            type="button"
            className="hy-link"
            onClick={() => {
              setTyped({ latitude: "", longitude: "" });
              onChange({ latitude: null, longitude: null, place_id: null });
              setStatus(null);
            }}
          >
            Remove the pin
          </button>
        ) : null}
      </div>
      {status ? (
        <p role={status.tone === "error" ? "alert" : "status"} className={status.tone === "error" ? "hy-field-error" : "hy-muted hy-small"}>
          {status.text}
        </p>
      ) : null}
      <div className="hy-set-form2">
        <Field label="Latitude" htmlFor={`${idPrefix}-latitude`} error={error}>
          <input id={`${idPrefix}-latitude`} className="hy-input" inputMode="decimal" value={typed.latitude} onChange={(e) => typedPin("latitude", e.target.value)} />
        </Field>
        <Field label="Longitude" htmlFor={`${idPrefix}-longitude`}>
          <input id={`${idPrefix}-longitude`} className="hy-input" inputMode="decimal" value={typed.longitude} onChange={(e) => typedPin("longitude", e.target.value)} />
        </Field>
      </div>
      <p className="hy-muted" style={{ fontSize: 12, margin: 0 }}>
        Map data © OpenStreetMap contributors. Address search by OpenStreetMap Nominatim.
      </p>
    </fieldset>
  );
}
