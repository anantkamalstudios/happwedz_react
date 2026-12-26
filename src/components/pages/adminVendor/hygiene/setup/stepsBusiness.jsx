// Steps 1–4 of the set-up: Your Business, Size & Turnover, FSSAI Licence, Equipment
// (HygieneTrack kitchen/type-step, size-step, licence-proto, equipment-counters).
import { PiWhatsappLogoLight, PiBuildingsLight, PiSparkleLight, PiIdentificationCardLight, PiMagnifyingGlassLight, PiSpinnerLight, PiFileTextLight, PiUploadSimpleLight, PiBellLight, PiStorefrontLight, PiUsersThreeLight, PiClockLight, PiThermometerSimpleLight, PiSnowflakeLight, PiFireLight, PiCookingPotLight, PiPackageLight, PiHandSoapLight, PiDropLight } from "react-icons/pi";
import React, { useEffect, useRef, useState } from "react";
import hygieneApi from "../hygieneApi";
import { Alert, Foot, Heading, Pill, Stepper } from "./setupUi";
import {
  BUSINESS_TYPE,
  EVENT_AREAS,
  GEOFENCE_DEFAULT,
  LICENCE_TYPES,
  TURNOVER_PILLS,
  cardInput,
  defaultShifts,
  errText,
  fieldErrors,
  mobileProblem,
} from "./setupUtil";

const REQUIRED = "This field is required.";

/* ---------- Step 1: Your Business ---------- */

export function TypeStep({ data, setData, onSaved }) {
  const outlet = data.properties?.[0] || null;
  const [name, setName] = useState(data.business?.name || "");
  const [city, setCity] = useState(outlet?.city || "");
  const [mobile, setMobile] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const problems = {
    name: name.trim().length >= 2 ? null : REQUIRED,
    city: city.trim().length >= 2 ? null : REQUIRED,
    mobile: data.needs_mobile ? mobileProblem(mobile) : null,
  };

  const next = async () => {
    setTried(true);
    if (Object.values(problems).some(Boolean)) return;
    setBusy(true);
    setError("");
    try {
      let saved = await hygieneApi.put("onboarding/business", {
        name: name.trim(),
        business_type: BUSINESS_TYPE,
        number_of_properties: data.business?.number_of_properties ?? 1,
        ...(data.needs_mobile ? { mobile } : {}),
      });
      if (!outlet) {
        saved = await hygieneApi.post("onboarding/properties", {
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
      } else if ((outlet.city || "") !== city.trim()) {
        saved = await hygieneApi.put(
          `onboarding/properties/${encodeURIComponent(outlet.id)}`,
          cardInput(outlet, { city: city.trim() })
        );
      }
      if (saved) setData(saved);
      await onSaved();
    } catch (err) {
      const fields = fieldErrors(err);
      setError(Object.keys(fields).length ? Object.values(fields).join(" ") : errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="hy-setup-type">
      <Heading
        id="hy-setup-type"
        step={1}
        title="Your Business"
        intro="We'll set up the right FSSAI checklist for you."
      />
      <div className="hy-setup-fixed">
        <span className="hy-setup-icon" aria-hidden="true">
          <PiBuildingsLight />
        </span>
        <div>
          <b>Banquet / Event Venue</b>
          <span className="hy-muted hy-small">Business Type</span>
        </div>
      </div>
      <div className="hy-setup-two">
        <div className="hy-field">
          <label className="hy-label" htmlFor="hy-setup-name">
            Business Name
          </label>
          <input
            id="hy-setup-name"
            className="hy-input"
            value={name}
            maxLength={150}
            placeholder="e.g. Annapurna Kitchen"
            aria-invalid={tried && problems.name ? true : undefined}
            onChange={(e) => setName(e.target.value)}
          />
          {tried && problems.name && <div className="hy-field-error">{problems.name}</div>}
        </div>
        <div className="hy-field">
          <label className="hy-label" htmlFor="hy-setup-city">
            City
          </label>
          <input
            id="hy-setup-city"
            className="hy-input"
            value={city}
            maxLength={100}
            placeholder="e.g. Nashik"
            aria-invalid={tried && problems.city ? true : undefined}
            onChange={(e) => setCity(e.target.value)}
          />
          {tried && problems.city && <div className="hy-field-error">{problems.city}</div>}
        </div>
        {data.needs_mobile && (
          <div className="hy-field hy-setup-span">
            <label className="hy-label" htmlFor="hy-setup-mobile">
              Your Mobile Number
            </label>
            <input
              id="hy-setup-mobile"
              className="hy-input"
              inputMode="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
            />
            {tried && problems.mobile && <div className="hy-field-error">{problems.mobile}</div>}
          </div>
        )}
      </div>
      <Alert>{error}</Alert>
      <Foot onNext={next} busy={busy} />
    </section>
  );
}

/* ---------- Step 2: Size & Turnover ---------- */

export function SizeStep({ data, kitchen, setData, reload, onBack, onNext }) {
  const outlet = data.properties?.[0] || null;
  const [savedBand, setSavedBand] = useState(null);
  const [outlets, setOutlets] = useState(data.business?.number_of_properties ?? 1);
  const [staff, setStaff] = useState(kitchen.profile?.staff_planned ?? Math.max(kitchen.staff?.length || 0, 8));
  const [shifts, setShifts] = useState(Math.max(1, Math.min(4, outlet?.shifts?.length ?? 2)));
  const [pill, setPill] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!outlet) return;
    let live = true;
    hygieneApi
      .get(`fssai/properties/${encodeURIComponent(outlet.id)}/documents`)
      .then((d) => live && setSavedBand(d?.property?.turnover_band ?? null))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [outlet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen =
    pill ||
    TURNOVER_PILLS.find((x) => x.key === kitchen.profile?.turnover)?.key ||
    TURNOVER_PILLS.find((x) => x.band === savedBand)?.key ||
    "50l_1_5cr";
  const meta = TURNOVER_PILLS.find((x) => x.key === chosen) || TURNOVER_PILLS[1];
  const verifiedType = kitchen.property?.fssai?.verified_at ? kitchen.property.fssai.licence_type : null;
  const shown = verifiedType || meta.licence;

  const next = async () => {
    if (!outlet) return;
    setBusy(true);
    setError("");
    try {
      if (outlets !== data.business?.number_of_properties && data.business?.name) {
        setData(
          await hygieneApi.put("onboarding/business", {
            name: data.business.name,
            business_type: data.business.business_type || BUSINESS_TYPE,
            number_of_properties: outlets,
          })
        );
      }
      await hygieneApi.patch("onboarding/kitchen/profile", { staff_planned: staff, turnover: chosen });
      if (shifts !== (outlet.shifts?.length ?? 0)) {
        setData(
          await hygieneApi.put(
            `onboarding/properties/${encodeURIComponent(outlet.id)}`,
            cardInput(outlet, { shifts: defaultShifts(shifts) })
          )
        );
      }
      await hygieneApi.put(`fssai/properties/${encodeURIComponent(outlet.id)}/licence`, {
        licence_type: verifiedType || meta.licence,
        licence_status: "active",
        turnover_band: meta.band,
      });
      // The first time: the kitchen kind's areas (cleaning tasks per area; changed later in Venues & areas).
      const areas = kitchen.areas?.length ? kitchen.areas.map((a) => a.name) : EVENT_AREAS;
      await hygieneApi.put("onboarding/kitchen/areas", { areas });
      await reload();
      onNext();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const counters = [
    { key: "outlets", label: "Outlets", icon: <PiStorefrontLight />, value: outlets, set: setOutlets, min: 1, max: 50 },
    { key: "staff", label: "Kitchen Staff", icon: <PiUsersThreeLight />, value: staff, set: setStaff, min: 1, max: 200 },
    { key: "shifts", label: "Shifts Per Day", icon: <PiClockLight />, value: shifts, set: setShifts, min: 1, max: 4 },
  ];

  return (
    <section aria-labelledby="hy-setup-size">
      <Heading
        id="hy-setup-size"
        step={2}
        title="How Big Is Your Operation?"
        intro="This sets the number of daily tasks and your licence level."
      />
      <div className="hy-setup-counters">
        {counters.map((c) => (
          <div key={c.key} className="hy-setup-counter">
            <div aria-hidden="true" style={{ fontSize: 26, color: "var(--hy-brand)", lineHeight: 1 }}>
              {c.icon}
            </div>
            <b>{c.label}</b>
            <Stepper value={c.value} min={c.min} max={c.max} label={c.label} onChange={c.set} />
          </div>
        ))}
      </div>

      <div className="hy-setup-section" role="group" aria-labelledby="hy-setup-turnover">
        <p id="hy-setup-turnover" className="hy-label">
          Annual Turnover
        </p>
        <div className="hy-setup-pills">
          {TURNOVER_PILLS.map((x) => (
            <Pill key={x.key} on={chosen === x.key} onClick={() => setPill(x.key)}>
              {x.label}
            </Pill>
          ))}
        </div>
      </div>

      <div className="hy-setup-detect">
        <span className="hy-setup-icon" aria-hidden="true">
          <PiSparkleLight />
        </span>
        <div>
          <b>
            {verifiedType
              ? `Your verified licence: ${LICENCE_TYPES[shown]}`
              : shown === "registration"
              ? "Looks like you need FSSAI Registration"
              : shown === "state"
              ? "Looks like you need an FSSAI State Licence"
              : "Looks like you need an FSSAI Central Licence"}
          </b>
          <small>
            {shown === "registration"
              ? "Schedule 4 · Part I + Part V · Food service checklist will be set up"
              : "Schedule 4 · Part II + Part V · Food service checklist will be set up"}
          </small>
        </div>
      </div>

      <Alert>{error}</Alert>
      <Foot onBack={onBack} onNext={next} busy={busy} disabled={!outlet} />
    </section>
  );
}

/* ---------- Step 3: FSSAI Licence ---------- */

const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
const DOCUMENT_FILE_TYPES = "application/pdf,image/jpeg,image/png,image/webp";
const digitsOnly = (v) => v.replace(/\D/g, "").slice(0, 14);

export function LicenceStep({ kitchen, setKitchen, onBack, onNext }) {
  const property = kitchen.property;
  const status = property?.fssai || null;
  const verified = Boolean(status?.verified_at);
  // HygieneTrack can make verification optional (Platform Admin → Integrations): then Continue works without it.
  const optional = status?.required === false;
  const [has, setHas] = useState(true);
  const [value, setValue] = useState(status?.number || "");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState(null);
  const [docs, setDocs] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [fileProblem, setFileProblem] = useState("");
  const [marking, setMarking] = useState(false);
  const [markError, setMarkError] = useState("");
  const fileInput = useRef(null);

  const ready = value.length === 14;
  const sameAsVerified = verified && value === status?.number;
  const fieldError = verifyError ? fieldErrors(verifyError).fssai_number : null;
  const certificate = (docs?.documents || []).find((d) => d.kind === "fssai_licence");

  const loadDocs = () => {
    if (!property) return;
    hygieneApi
      .get(`fssai/properties/${encodeURIComponent(property.id)}/documents`)
      .then(setDocs)
      .catch(() => {});
  };
  useEffect(loadDocs, [property?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const verify = async (e) => {
    e.preventDefault();
    if (!ready || !status?.available || sameAsVerified) return;
    setVerifying(true);
    setVerifyError(null);
    try {
      setKitchen(await hygieneApi.post("onboarding/kitchen/fssai/verify", { fssai_number: value }));
    } catch (err) {
      setVerifyError(err);
    } finally {
      setVerifying(false);
    }
  };

  const pickFile = async (file) => {
    if (!file || !property) return;
    if (file.size > DOCUMENT_MAX_BYTES) {
      setFileProblem("The file is larger than 10 MB.");
      return;
    }
    setFileProblem("");
    setUploading(true);
    try {
      const q = new URLSearchParams({ kind: "fssai_licence", property_id: property.id });
      if (status?.number) q.set("number", status.number);
      if (file.name) q.set("name", file.name.slice(0, 200));
      await hygieneApi.upload(`fssai/documents?${q.toString()}`, file);
      loadDocs();
    } catch (err) {
      setFileProblem(errText(err));
    } finally {
      setUploading(false);
    }
  };

  const next = async () => {
    setMarking(true);
    setMarkError("");
    try {
      // Optional: a full number that was not verified is saved as it is.
      const body = optional && has && !verified && ready ? { fssai_number: value } : {};
      setKitchen(await hygieneApi.put("onboarding/kitchen/steps/licence", body));
      onNext();
    } catch (err) {
      setMarkError(errText(err));
    } finally {
      setMarking(false);
    }
  };

  const hint = fieldError
    ? fieldError
    : sameAsVerified
    ? "✓ FSSAI Licence Verified"
    : ready
    ? status?.available
      ? "✓ Looks valid. Press Verify."
      : "✓ Looks valid."
    : `${14 - value.length} ${14 - value.length === 1 ? "digit" : "digits"} to go`;

  return (
    <section aria-labelledby="hy-setup-licence">
      <Heading
        id="hy-setup-licence"
        step={3}
        title="Your FSSAI Licence"
        intro="Add it once. We'll remind you before every annual fee."
      />
      <div role="radiogroup" aria-label="Your FSSAI Licence" className="hy-setup-choices">
        <button
          type="button"
          role="radio"
          aria-checked={has}
          className={`hy-setup-choice ${has ? "is-on" : ""}`}
          onClick={() => setHas(true)}
        >
          <span className="hy-setup-icon" aria-hidden="true">
            <PiIdentificationCardLight />
          </span>
          <span>
            <b>Yes, I Have One</b>
            <small>Registration or licence</small>
          </span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!has}
          className={`hy-setup-choice ${!has ? "is-on" : ""}`}
          onClick={() => setHas(false)}
        >
          <span className="hy-setup-icon" aria-hidden="true">
            <PiMagnifyingGlassLight />
          </span>
          <span>
            <b>Not Yet</b>
            <small>Applying or not sure</small>
          </span>
        </button>
      </div>

      {has ? (
        <>
          <form noValidate onSubmit={verify}>
            <label className="hy-label" htmlFor="hy-setup-fssai">
              14-Digit FSSAI Number
            </label>
            <div className="hy-setup-fssai-row">
              <input
                id="hy-setup-fssai"
                className="hy-input hy-setup-fssai"
                inputMode="numeric"
                autoComplete="off"
                placeholder="••••••••••••••"
                value={value}
                aria-invalid={fieldError ? true : undefined}
                onChange={(e) => {
                  setValue(digitsOnly(e.target.value));
                  setVerifyError(null);
                }}
              />
              <button
                type="submit"
                className="hy-btn hy-btn-primary"
                disabled={!ready || !status?.available || verifying || sameAsVerified}
              >
                {sameAsVerified ? "Verified" : verifying ? "Verifying…" : "Verify"}
              </button>
            </div>
            <p className={`hy-setup-hint ${fieldError ? "is-bad" : sameAsVerified || ready ? "is-ok" : ""}`}>{hint}</p>
            {!status?.available && !optional && (
              <div className="hy-note">
                FSSAI verification is not switched on yet. Please contact HappyWedz support.
              </div>
            )}
            {verifyError && !fieldError && <Alert>{errText(verifyError)}</Alert>}
          </form>

          {verified && status && (
            <div className="hy-setup-verified">
              <p className="hy-setup-span" style={{ color: "var(--hy-green)", fontWeight: 700 }}>
                ✓ {status.registered_name || "FSSAI Licence Verified"}
              </p>
              <p>
                <span className="hy-muted">Licence Type: </span>
                {status.last?.licence_category || (status.licence_type ? LICENCE_TYPES[status.licence_type] : "—")}
              </p>
              <p>
                <span className="hy-muted">Status: </span>
                {status.last?.status_desc || "—"}
              </p>
              {status.last?.address && <p className="hy-muted hy-setup-span">{status.last.address}</p>}
            </div>
          )}

          <button
            type="button"
            className="hy-setup-upload hy-setup-section"
            onClick={() => fileInput.current?.click()}
            disabled={!property || uploading}
          >
            <span aria-hidden="true" style={{ fontSize: 28 }}>
              {uploading ? <PiSpinnerLight /> : certificate ? <PiFileTextLight /> : <PiUploadSimpleLight />}
            </span>
            <b>
              {uploading
                ? "Uploading…"
                : certificate
                ? `Uploaded: ${certificate.file_name || ""}`
                : "Upload Your Licence Certificate"}
            </b>
            {certificate ? "Click to replace it" : "PDF or photo · stored in your document vault"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept={DOCUMENT_FILE_TYPES}
            style={{ display: "none" }}
            tabIndex={-1}
            aria-label="Upload Your Licence Certificate"
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {fileProblem && <div className="hy-field-error">{fileProblem}</div>}

          <div className="hy-setup-reminders">
            {[60, 30, 7].map((d) => (
              <div key={d}>
                <b>{d}</b>
                <small>days before</small>
              </div>
            ))}
            <div className="is-green">
              <b aria-hidden="true"><PiWhatsappLogoLight style={{ color: "#25D366", fontSize: 24 }} /></b>
              <small>WhatsApp reminder</small>
            </div>
          </div>
        </>
      ) : (
        <div className="hy-note">
          <b>{optional ? "You can continue without a verified licence." : "HygieneTrack needs an FSSAI licence."}</b>
          <br />
          Come back to verify your number once it is issued.
        </div>
      )}

      <Alert>{markError}</Alert>
      <Foot onBack={onBack} onNext={next} busy={marking} disabled={optional ? has && value.length > 0 && !ready : !verified} />
      {!verified && !(optional && !has) && (
        <p className="hy-muted hy-small" style={{ textAlign: "right", marginTop: 8 }}>
          {optional
            ? "You can continue without a verified licence."
            : "HygieneTrack is for FSSAI-licensed food businesses. You can continue once your licence is verified."}
        </p>
      )}
    </section>
  );
}

/* ---------- Step 4: Equipment ---------- */

const COUNTERS = [
  { key: "fridge", type: "fridge", icon: <PiThermometerSimpleLight />, one: "Refrigerator", many: "Refrigerators", hint: "≤5°C · 3× daily" },
  { key: "freezer", type: "freezer", icon: <PiSnowflakeLight />, one: "Freezer", many: "Freezers", hint: "≤−18°C · 3× daily" },
  { key: "hot_holding", type: "hot_holding", icon: <PiFireLight />, one: "Hot Holding Unit", many: "Hot Holding Units", hint: "≥63°C" },
  { key: "cooking", type: "other", icon: <PiCookingPotLight />, one: "Cooking Station", many: "Cooking Stations", hint: "Core temp logs" },
  { key: "dry_store", type: "other", icon: <PiPackageLight />, one: "Dry Store", many: "Dry Stores", hint: "FIFO · pest check" },
  { key: "handwash", type: "other", icon: <PiHandSoapLight />, one: "Hand-Wash Station", many: "Hand-Wash Stations", hint: "Soap & towel check" },
  { key: "fryer", type: "fryer", icon: <PiDropLight />, one: "Fryer", many: "Fryers", hint: "Oil quality check" },
  { key: "probe", type: "probe", icon: <PiThermometerSimpleLight />, one: "Food Thermometer", many: "Food Thermometers", hint: "Core temperatures" },
];
const WATERS = [
  ["municipal", "Municipal"],
  ["borewell", "Borewell"],
  ["ro_plant", "RO Plant"],
  ["tanker", "Tanker"],
];

export function EquipmentStep({ kitchen, setKitchen, reload, onBack, onNext }) {
  const propertyId = kitchen.property?.id;
  const [water, setWater] = useState(kitchen.profile?.water_source || "municipal");
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const firstArea = kitchen.areas?.[0]?.name ?? null;

  const itemsOf = (c) =>
    (kitchen.equipment || []).filter((e) =>
      c.type === "other"
        ? e.type === "other" && e.name.toLowerCase().startsWith(c.one.toLowerCase())
        : e.type === c.type
    );

  const change = async (c, nextCount) => {
    if (!propertyId) return;
    const items = itemsOf(c);
    setChanging(true);
    setError("");
    try {
      if (nextCount > items.length) {
        await hygieneApi.post(`registers/properties/${encodeURIComponent(propertyId)}/equipment`, {
          name: `${c.one} ${items.length + 1}`,
          type: c.type,
          location: firstArea,
          condition: "good",
        });
      } else if (nextCount < items.length) {
        const last = items[items.length - 1];
        if (!last) return;
        await hygieneApi.put(`registers/equipment/${encodeURIComponent(last.id)}`, {
          name: last.name,
          type: last.type,
          location: last.location,
          condition: "good",
          active: false,
        });
      }
      await reload();
    } catch (err) {
      setError(errText(err));
    } finally {
      setChanging(false);
    }
  };

  const next = async () => {
    setBusy(true);
    setError("");
    try {
      if (water !== kitchen.profile?.water_source) {
        setKitchen(await hygieneApi.patch("onboarding/kitchen/profile", { water_source: water }));
      }
      setKitchen(await hygieneApi.put("onboarding/kitchen/steps/equipment", {}));
      onNext();
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="hy-setup-equipment">
      <Heading
        id="hy-setup-equipment"
        step={4}
        title="What's In Your Kitchen?"
        intro="Each item gets its own temperature or cleaning task."
      />
      <ul className="hy-setup-items">
        {COUNTERS.map((c) => (
          <li key={c.key} className="hy-setup-item">
            <span className="hy-setup-icon" aria-hidden="true" style={{ background: "var(--hy-bg)" }}>
              {c.icon}
            </span>
            <div className="hy-setup-item-text">
              <b>{c.many}</b>
              <small>{c.hint}</small>
            </div>
            <Stepper
              small
              value={itemsOf(c).length}
              min={0}
              max={30}
              label={c.many}
              busy={changing}
              onChange={(n) => change(c, n)}
            />
          </li>
        ))}
      </ul>

      <div className="hy-setup-section" role="group" aria-labelledby="hy-setup-water">
        <p id="hy-setup-water" className="hy-label">
          Water Source
        </p>
        <div className="hy-setup-pills">
          {WATERS.map(([k, label]) => (
            <Pill key={k} on={water === k} onClick={() => setWater(k)}>
              {label}
            </Pill>
          ))}
        </div>
      </div>

      <Alert>{error}</Alert>
      <Foot onBack={onBack} onNext={next} busy={busy} disabled={changing} />
    </section>
  );
}
