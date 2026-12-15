import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import "leaflet/dist/leaflet.css";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import { getCountries, getCities, isIndia } from "../../../../services/api/geoApi";
import StateSelect from "../shared/StateSelect";
import { distanceKm, isRealStreetAddress, isValidPin, normaliseState } from "../../../../utils/vendorValidation";
import { useStorefrontSave } from "../storefront/StorefrontSaveContext";

// A pin further than this from the city it claims is almost certainly misplaced.
const PIN_WARN_KM = 50;

// Links from elsewhere in the dashboard (the Google Profile tab's "Street address
// is missing") name the field to fix: ?section=vendor-location&field=address.
const FIELD_INPUT_IDS = {
  address: "sf-location-address",
  city: "sf-location-city",
  state: "sf-location-state",
  pin: "sf-location-pincode",
  pincode: "sf-location-pincode",
};

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "/images/location.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const NOMINATIM_HEADERS = {
  "User-Agent": "HappyWedz/1.0 (vendor location)",
  Accept: "application/json",
};

async function searchLocations(query) {
  const q = query?.trim();
  if (!q || q.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    q,
  )}&limit=6&addressdetails=1`;
  const res = await fetch(url, { headers: NOMINATIM_HEADERS });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function MapRecenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] != null && center[1] != null) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);
  return null;
}

const VendorLocation = ({ formData, setFormData, onSave }) => {
  // Saved from the shared save bar (Storefront).
  useStorefrontSave({ save: () => handleSave() });

  const city =
    (formData.location && formData.location.city) || formData.city || "";
  const location = formData.location || {
    address: "",
    state: "",
    country: "India",
    pincode: "",
    latitude: "",
    longitude: "",
    landmark: "",
    serviceAreas: [],
  };

  const [countries, setCountries] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState(
    location.country || "India",
  );
  const [cities, setCities] = useState([]);
  const [cityInput, setCityInput] = useState(city || "");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [locationSearch, setLocationSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchDebounceRef = useRef(null);
  const searchWrapRef = useRef(null);

  const [errors, setErrors] = useState({});

  // Focus the field a deep link asked for, once the form is on screen.
  useEffect(() => {
    const field = new URLSearchParams(window.location.search).get("field");
    const el = field && FIELD_INPUT_IDS[field] && document.getElementById(FIELD_INPUT_IDS[field]);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  }, []);

  const [markerPos, setMarkerPos] = useState(() => {
    const lat = parseFloat(location.latitude);
    const lng = parseFloat(location.longitude);
    return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
  });

  useEffect(() => {
    const nextCity =
      (formData.location && formData.location.city) || formData.city || "";
    setCityInput(nextCity);
  }, [formData.location?.city, formData.city]);

  useEffect(() => {
    getCountries()
      .then((list) => setCountries(list.map((c) => c.name)))
      .catch(() => setCountries([]));
  }, []);

  useEffect(() => {
    if (!selectedCountry) return;
    getCities(selectedCountry)
      .then((list) => setCities(list))
      .catch(() => setCities([]));
    handleInputChange("country", selectedCountry);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry]);

  useEffect(() => {
    const lat = parseFloat(location.latitude);
    const lng = parseFloat(location.longitude);
    if (isFinite(lat) && isFinite(lng)) setMarkerPos({ lat, lng });
  }, [location.latitude, location.longitude]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const venueIdentity = (prev) => {
    const vm = prev.venue_master || prev.attributes?.venue_master;
    return vm?.identity || {};
  };

  const exactLocationText =
    location.exact_location_text ??
    venueIdentity(formData).exact_location_text ??
    "";
  const mapPinUrl =
    location.map_pin_url ?? venueIdentity(formData).map_pin_url ?? "";

  const patchVenueIdentityFields = (fields) => {
    setFormData((prev) => {
      const nextLocation = { ...(prev.location || {}), ...fields };
      const vm = prev.venue_master || prev.attributes?.venue_master;
      if (!vm) {
        return { ...prev, location: nextLocation };
      }
      const nextVm = {
        ...vm,
        identity: { ...(vm.identity || {}), ...fields },
      };
      return {
        ...prev,
        location: nextLocation,
        venue_master: nextVm,
        attributes: { ...(prev.attributes || {}), venue_master: nextVm },
      };
    });
  };

  const applyCoordinates = useCallback((lat, lng, extras = {}) => {
    setMarkerPos({ lat, lng });
    setFormData((prev) => ({
      ...prev,
      ...(extras.city ? { city: extras.city } : {}),
      location: {
        ...(prev.location || {}),
        latitude: String(lat),
        longitude: String(lng),
        ...(extras.address != null ? { address: extras.address } : {}),
        ...(extras.city != null ? { city: extras.city } : {}),
        ...(extras.state != null ? { state: normaliseState(extras.state) } : {}),
        ...(extras.pincode != null ? { pincode: extras.pincode } : {}),
        ...(extras.country != null ? { country: extras.country } : {}),
      },
    }));
    if (extras.city) setCityInput(extras.city);
    if (extras.country) setSelectedCountry(extras.country);
  }, [setFormData]);

  const handleInputChange = (field, value) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    setFormData((prev) => ({
      ...prev,
      ...(field === "city" ? { city: value } : {}),
      location: {
        ...prev.location,
        [field]: value,
      },
    }));
  };

  const runLocationSearch = (query) => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    const q = query.trim();
    if (q.length < 3) {
      setSearchResults([]);
      setShowSearchDropdown(false);
      return;
    }
    searchDebounceRef.current = setTimeout(async () => {
      setSearchLoading(true);
      setShowSearchDropdown(true);
      try {
        const results = await searchLocations(q);
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 450);
  };

  const selectSearchResult = (item) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (!isFinite(lat) || !isFinite(lng)) return;

    const addr = item.address || {};
    const display = item.display_name || "";
    const cityName =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      "";
    const stateName = addr.state || "";
    const pincode = addr.postcode || "";
    const countryName = addr.country || selectedCountry || "India";
    const street = [addr.house_number, addr.road, addr.suburb]
      .filter(Boolean)
      .join(", ");

    setLocationSearch(display);
    setShowSearchDropdown(false);
    setSearchResults([]);

    applyCoordinates(lat, lng, {
      address: street || display.split(",")[0] || location.address,
      city: cityName,
      state: stateName,
      pincode,
      country: countryName,
    });

    patchVenueIdentityFields({
      exact_location_text: display,
      map_pin_url: `https://www.google.com/maps?q=${lat},${lng}`,
    });
  };

  const DEFAULT_CENTER = [22.3511148, 78.6677428];
  const DEFAULT_ZOOM = 5;
  const SELECTED_ZOOM = 15;

  const mapCenter = markerPos
    ? [markerPos.lat, markerPos.lng]
    : DEFAULT_CENTER;
  const mapZoom = markerPos ? SELECTED_ZOOM : DEFAULT_ZOOM;

  const ClickMarker = () => {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng;
        applyCoordinates(lat, lng);
        patchVenueIdentityFields({
          map_pin_url: `https://www.google.com/maps?q=${lat},${lng}`,
        });
      },
    });
    return markerPos ? (
      <Marker position={[markerPos.lat, markerPos.lng]} />
    ) : null;
  };

  // Each rule for one field, so a field can be checked when the vendor leaves
  // it as well as all together on Save.
  const fieldRules = {
    address: () => {
      const address = String(location.address || "").trim();
      if (!address) return "Enter your street address (building, street, area).";
      if (!isRealStreetAddress(address, { city: cityInput, state: location.state, pincode: location.pincode })) {
        return "This is only your city or state. Add the building, street or area, e.g. 12 College Road.";
      }
      return null;
    },
    city: () => (String(cityInput || "").trim() ? null : "Enter your city."),
    state: () =>
      isIndia(selectedCountry) && !String(location.state || "").trim() ? "Choose your state." : null,
    pincode: () => {
      if (!isIndia(selectedCountry)) return null;
      if (!String(location.pincode || "").trim()) return "Enter your 6-digit PIN code.";
      return isValidPin(location.pincode) ? null : "A PIN code has 6 digits, e.g. 422005.";
    },
  };

  const validate = () => {
    const next = {};
    for (const [key, rule] of Object.entries(fieldRules)) {
      const message = rule();
      if (message) next[key] = message;
    }
    return next;
  };

  /** Check one field as the vendor leaves it. */
  const checkField = (key) => {
    const message = fieldRules[key]?.();
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  };

  // Where the city is on the map, to tell whether the pin is anywhere near it.
  const [cityPoint, setCityPoint] = useState(null);
  useEffect(() => {
    const name = String(cityInput || "").trim();
    if (name.length < 3) {
      setCityPoint(null);
      return undefined;
    }
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const results = await searchLocations(
          [name, location.state, isIndia(selectedCountry) ? "India" : selectedCountry].filter(Boolean).join(", "),
        );
        const first = results[0];
        const lat = parseFloat(first?.lat);
        const lng = parseFloat(first?.lon);
        if (live) setCityPoint(isFinite(lat) && isFinite(lng) ? { lat, lng } : null);
      } catch {
        if (live) setCityPoint(null);
      }
    }, 800);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [cityInput, location.state, selectedCountry]);

  const pinDistance = markerPos && cityPoint ? distanceKm(markerPos, cityPoint) : null;
  const pinLooksWrong = pinDistance !== null && pinDistance > PIN_WARN_KM;

  const handleSave = () => {
    const next = validate();
    setErrors(next);
    const first = ["address", "city", "state", "pincode"].find((k) => next[k]);
    if (first) {
      const el = document.getElementById(FIELD_INPUT_IDS[first]);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return;
    }
    return onSave?.();
  };

  const fieldError = (key) =>
    errors[key] ? (
      <div id={`${FIELD_INPUT_IDS[key]}-error`} className="invalid-feedback d-block">
        {errors[key]}
      </div>
    ) : null;

  const filteredCities = cities.filter((c) =>
    c.toLowerCase().includes(cityInput.toLowerCase()),
  );

  return (
    <div className="my-5">
      <div className="p-3 border rounded bg-white">
        <h4 className="mb-3 fw-bold">Location & Service Areas</h4>

        {/* Search + map at top */}
        <div className="col-12 mb-3 position-relative" ref={searchWrapRef}>
          <label className="form-label fs-16 fw-semibold">
            Search location
          </label>
          <div className="d-flex flex-column flex-sm-row gap-2">
            <input
              type="text"
              className="form-control fs-14 flex-grow-1"
              value={locationSearch}
              onChange={(e) => {
                setLocationSearch(e.target.value);
                runLocationSearch(e.target.value);
              }}
              onFocus={() =>
                locationSearch.trim().length >= 3 && setShowSearchDropdown(true)
              }
              placeholder="Search venue, area, city, landmark…"
              autoComplete="off"
            />
            <button
              type="button"
              className="btn btn-primary fs-14 flex-shrink-0"
              style={{ minWidth: "100px" }}
              disabled={searchLoading || locationSearch.trim().length < 3}
              onClick={() => runLocationSearch(locationSearch)}
            >
              {searchLoading ? "Searching…" : "Search"}
            </button>
          </div>
          {showSearchDropdown && (
            <ul
              className="list-group position-absolute w-100 shadow-sm mt-1"
              style={{
                maxHeight: "220px",
                overflowY: "auto",
                zIndex: 1100,
              }}
            >
              {searchLoading ? (
                <li className="list-group-item text-muted fs-14">
                  Searching…
                </li>
              ) : searchResults.length > 0 ? (
                searchResults.map((item) => (
                  <li
                    key={item.place_id || `${item.lat}-${item.lon}`}
                    className="list-group-item list-group-item-action fs-14"
                    style={{ cursor: "pointer" }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectSearchResult(item)}
                  >
                    {item.display_name}
                  </li>
                ))
              ) : locationSearch.trim().length >= 3 ? (
                <li className="list-group-item text-muted fs-14">
                  No locations found
                </li>
              ) : null}
            </ul>
          )}
          <p className="text-muted fs-12 mt-1 mb-0">
            Pick a result or click on the map below to set your pin.
          </p>
        </div>

        <div className="col-12 mb-4">
          <div
            className="border rounded overflow-hidden"
            style={{ height: 340, zIndex: 1 }}
          >
            <MapContainer
              center={mapCenter}
              zoom={mapZoom}
              scrollWheelZoom
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapRecenter center={mapCenter} zoom={mapZoom} />
              <ClickMarker />
            </MapContainer>
          </div>
          {pinLooksWrong && (
            <div className="alert alert-warning d-flex flex-wrap align-items-center gap-2 mt-2 mb-0 py-2 fs-14" role="status">
              <span>
                Your map pin is about {Math.round(pinDistance)} km from {cityInput}. Couples use it for
                directions — check that it is on your venue.
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  applyCoordinates(cityPoint.lat, cityPoint.lng);
                  patchVenueIdentityFields({
                    map_pin_url: `https://www.google.com/maps?q=${cityPoint.lat},${cityPoint.lng}`,
                  });
                }}
              >
                Move pin to {cityInput}
              </button>
            </div>
          )}
          {markerPos && (
            <p className="text-muted fs-12 mt-2 mb-0">
              Pin: {markerPos.lat.toFixed(6)}, {markerPos.lng.toFixed(6)}
            </p>
          )}
        </div>

        <div className="row">
          <div className="col-12 mb-3">
            <label htmlFor={FIELD_INPUT_IDS.address} className="form-label fs-16 fw-semibold">
              Street address *
            </label>
            <input
              id={FIELD_INPUT_IDS.address}
              type="text"
              className={`form-control fs-14${errors.address ? " is-invalid" : ""}`}
              value={location.address || ""}
              onChange={(e) => handleInputChange("address", e.target.value)}
              onBlur={() => checkField("address")}
              placeholder="Building, street, area — e.g. 12 College Road, Gangapur"
              aria-required="true"
              aria-invalid={!!errors.address || undefined}
              aria-describedby={errors.address ? `${FIELD_INPUT_IDS.address}-error` : undefined}
            />
            {fieldError("address")}
          </div>

          <div className="col-md-6 mb-3">
            <label className="form-label fs-16 fw-semibold">Country *</label>
            <select
              className="form-select fs-14"
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                setCityInput("");
                handleInputChange("city", "");
              }}
            >
              {countries.length > 0 ? (
                countries.map((country, idx) => (
                  <option key={idx} value={country}>
                    {country}
                  </option>
                ))
              ) : (
                <option>Loading countries...</option>
              )}
            </select>
          </div>

          <div className="col-md-6 mb-3 position-relative">
            <label htmlFor={FIELD_INPUT_IDS.city} className="form-label fs-16 fw-semibold">City *</label>
            <input
              id={FIELD_INPUT_IDS.city}
              type="text"
              className={`form-control fs-14${errors.city ? " is-invalid" : ""}`}
              aria-required="true"
              aria-invalid={!!errors.city || undefined}
              aria-describedby={errors.city ? `${FIELD_INPUT_IDS.city}-error` : undefined}
              value={cityInput}
              onChange={(e) => {
                setCityInput(e.target.value);
                handleInputChange("city", e.target.value);
                setShowSuggestions(true);
              }}
              onBlur={() => {
                setTimeout(() => setShowSuggestions(false), 200);
                checkField("city");
              }}
              placeholder="Enter city"
              autoComplete="off"
            />
            {showSuggestions && cityInput && filteredCities.length > 0 && (
              <ul
                className="list-group position-absolute w-100 shadow-sm"
                style={{ maxHeight: "200px", overflowY: "auto", zIndex: 1000 }}
              >
                {filteredCities.slice(0, 15).map((c, idx) => (
                  <li
                    key={idx}
                    className="list-group-item list-group-item-action"
                    onClick={() => {
                      setCityInput(c);
                      handleInputChange("city", c);
                      setShowSuggestions(false);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    {c}
                  </li>
                ))}
              </ul>
            )}
            {fieldError("city")}
          </div>

          <div className="col-md-4 mb-3">
            <label htmlFor={FIELD_INPUT_IDS.state} className="form-label fs-16 fw-semibold">
              State *
            </label>
            {isIndia(selectedCountry) ? (
              <StateSelect
                id={FIELD_INPUT_IDS.state}
                value={location.state}
                onChange={(v) => handleInputChange("state", v)}
                invalid={!!errors.state}
                describedBy={errors.state ? `${FIELD_INPUT_IDS.state}-error` : undefined}
                required
              />
            ) : (
              <input
                id={FIELD_INPUT_IDS.state}
                type="text"
                className="form-control fs-14"
                value={location.state || ""}
                onChange={(e) => handleInputChange("state", e.target.value)}
                placeholder="Enter state or region"
              />
            )}
            {fieldError("state")}
          </div>

          <div className="col-md-4 mb-3">
            <label htmlFor={FIELD_INPUT_IDS.pincode} className="form-label fs-16 fw-semibold">
              PIN code *
            </label>
            <input
              id={FIELD_INPUT_IDS.pincode}
              type="text"
              inputMode="numeric"
              maxLength={isIndia(selectedCountry) ? 6 : 12}
              className={`form-control fs-14${errors.pincode ? " is-invalid" : ""}`}
              value={location.pincode || ""}
              onChange={(e) => handleInputChange("pincode", e.target.value.trim())}
              onBlur={() => checkField("pincode")}
              placeholder="6 digits, e.g. 422005"
              aria-required="true"
              aria-invalid={!!errors.pincode || undefined}
              aria-describedby={errors.pincode ? `${FIELD_INPUT_IDS.pincode}-error` : undefined}
            />
            {fieldError("pincode")}
          </div>

          <div className="col-md-4 mb-3">
            <label className="form-label fs-16 fw-semibold">Landmark</label>
            <input
              type="text"
              className="form-control fs-14"
              value={location.landmark}
              onChange={(e) => handleInputChange("landmark", e.target.value)}
              placeholder="Enter nearby landmark"
            />
          </div>

          <div className="col-12 mb-3">
            <label className="form-label fs-16 fw-semibold">
              Exact location (text)
            </label>
            <input
              type="text"
              className="form-control fs-14"
              value={exactLocationText}
              onChange={(e) =>
                patchVenueIdentityFields({
                  exact_location_text: e.target.value,
                })
              }
              placeholder="Building name, sector, landmark details"
            />
          </div>

          <div className="col-12 mb-3">
            <label className="form-label fs-16 fw-semibold">
              Google Map link / pin URL
            </label>
            <input
              type="url"
              className="form-control fs-14"
              value={mapPinUrl}
              onChange={(e) =>
                patchVenueIdentityFields({ map_pin_url: e.target.value })
              }
              placeholder="https://maps.google.com/…"
            />
            {mapPinUrl ? (
              <a
                href={mapPinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="fs-14 d-inline-block mt-1"
              >
                Open map link
              </a>
            ) : null}
          </div>
        </div>

      </div>
    </div>
  );
};

export default VendorLocation;
