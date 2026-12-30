import React, { useMemo, useState } from "react";
import { formatRupees, normaliseGuestPricing } from "../../utils/guestPricing";
import { guestTable, priceOptions, priceSelection } from "../../utils/priceOptions";
import { clock, packageIncludes } from "../../utils/priceOptionsForm";
import { isPureVeg } from "../../utils/foodServed";
import FormattedText from "../common/FormattedText";
import ReadMore from "../common/ReadMore";
import PriceBreakdown from "./PriceBreakdown";

const PINK = "#ed1173";
const keyOf = (option) => `${option.type}:${option.id}`;
const unitWords = { event: "", guest: " per guest", shift: " per shift" };

const Tick = ({ id, checked, onChange, label, note }) => (
  <div className="form-check mb-1">
    <input className="form-check-input" type="checkbox" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <label className="form-check-label fs-14" htmlFor={id}>
      {label}
      {note && <span className="d-block text-secondary fs-12">{note}</span>}
    </label>
  </div>
);

const OptionCard = ({ option, on, onPick, onEnquire, pureVeg }) => {
  const d = option.details;
  const rent = option.type === "venue_rent";
  const facts = rent
    ? [
        ["Areas", d.areas],
        ["Time", [clock(d.startTime), clock(d.endTime)].filter(Boolean).join(" to ")],
        ["Guests", d.maxGuests ? `Up to ${option.maxGuests}` : ""],
        ["Outside caterer", option.outsideCaterer.allowed ? `Allowed${option.outsideCaterer.charge ? `, ${formatRupees(option.outsideCaterer.charge)}` : ""}` : "Not allowed"],
        ["Outside decorator", option.outsideDecorator.allowed ? `Allowed${option.outsideDecorator.charge ? `, ${formatRupees(option.outsideDecorator.charge)}` : ""}` : "Not allowed"],
        ["Refundable deposit", option.deposit ? formatRupees(option.deposit) : ""],
      ].filter(([, value]) => value)
    : packageIncludes(d);
  const photos = Array.isArray(d.decor?.photos) ? d.decor.photos.slice(0, 4) : [];
  const id = `price-option-${option.type}-${option.id}`;

  return (
    <div className="col-md-6">
      <label
        htmlFor={id}
        className="d-block h-100 p-3 rounded-3"
        style={{ cursor: "pointer", fontWeight: 400, border: `2px solid ${on ? PINK : "#eef2f6"}`, background: on ? "#fff8fb" : "#fff" }}
      >
        <span className="d-flex align-items-start gap-2">
          <input type="radio" id={id} name="price-option" className="form-check-input mt-1 flex-shrink-0" checked={on} onChange={onPick} />
          <span className="flex-grow-1" style={{ minWidth: 0 }}>
            <span className="d-flex justify-content-between gap-2 flex-wrap">
              <span className="fw-semibold text-dark fs-16">{option.name}</span>
              <span className="fw-bold fs-16 text-nowrap" style={{ color: PINK }}>{formatRupees(option.basePrice)}</span>
            </span>
            <span className="d-block text-secondary fs-13">
              {rent
                ? "Per shift"
                : `Includes ${option.guestsIncluded} guests${option.extraGuestPrice ? `, then ${formatRupees(option.extraGuestPrice)} per extra guest` : ""}`}
            </span>
          </span>
        </span>
        {(facts.length > 0 || option.description) && (
          <ReadMore as="span" height={120} background={on ? "#fff8fb" : "#fff"}>
            {facts.length > 0 && (
              <span className="d-block mt-2">
                {facts.map(([label, value]) => (
                  <span className="d-block fs-13" key={label}>
                    <span className="text-secondary">{label}:</span> {value}
                  </span>
                ))}
              </span>
            )}
            {option.description && <FormattedText text={option.description} className="text-secondary fs-13 mt-2 mb-0" />}
          </ReadMore>
        )}
        {rent && pureVeg && option.outsideCaterer.allowed && (
          <span className="d-block fs-13 mt-2" style={{ color: "#1b7a43" }}>
            This is a pure veg venue. Outside caterers must serve only pure veg food.
          </span>
        )}
        {photos.length > 0 && (
          <span className="d-flex gap-2 mt-2">
            {photos.map((url) => (
              <img key={url} src={url} alt={`${option.name} decoration`} loading="lazy" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 8 }} />
            ))}
          </span>
        )}
        {onEnquire && (
          <button
            type="button" className="btn btn-outline-primary btn-sm w-100 mt-3 fw-semibold"
            onClick={(e) => { e.preventDefault(); onEnquire(); }}
          >
            {rent ? "Get rental price" : `Get ${option.name} price`}
          </button>
        )}
      </label>
    </div>
  );
};

/**
 * Packages and the venue on rent as cards: pick one, give guests and shifts, and
 * see every line of the price. `onChange` gets the choice once the couple has
 * touched it, so the enquiry can carry it.
 */
const PriceOptionPicker = ({ attributes, onChange, onEnquire }) => {
  const options = useMemo(() => priceOptions(attributes), [attributes]);
  const pureVeg = isPureVeg(attributes);
  const maxShifts = normaliseGuestPricing(attributes?.guest_pricing).maxDays || 1;
  const start = options[0];
  const [choice, setChoice] = useState(() => ({
    type: start?.type,
    id: start?.id,
    name: start?.name,
    guests: String(start?.guestsIncluded || Math.min(start?.maxGuests || 100, 100)),
    shifts: "1",
    charges: [],
    addOns: [],
    outsideCaterer: false,
    outsideDecorator: false,
  }));
  if (!start) return null;

  const option = options.find((o) => o.type === choice.type && o.id === choice.id) || start;
  const quote = priceSelection(attributes, choice);
  const change = (partial) => {
    const next = { ...choice, ...partial };
    setChoice(next);
    onChange?.(next);
  };
  const pick = (o) => {
    // Keep the extras already ticked when it is the same card again.
    if (o.type === choice.type && o.id === choice.id) return change({});
    return change({ type: o.type, id: o.id, name: o.name, charges: [], addOns: [], outsideCaterer: false, outsideDecorator: false });
  };
  const toggle = (field, name, on) =>
    change({ [field]: on ? [...choice[field], name] : choice[field].filter((n) => n !== name) });

  const conditional = option.chargesPerShift.filter((c) => c.condition);
  const table = guestTable(option);
  const groups = [
    ["Packages", options.filter((o) => o.type === "package")],
    ["Venue on rent", options.filter((o) => o.type === "venue_rent")],
  ].filter(([, items]) => items.length);

  return (
    <div className="p-3 p-md-4" style={{ borderRadius: 14, border: "1px solid #eef2f6", background: "#fff" }}>
      {groups.map(([title, items]) => (
        <div className="mb-4" key={title}>
          <h5 className="fw-bold fs-18 mb-3">{title}</h5>
          <div className="row g-3">
            {items.map((o) => (
              <OptionCard key={keyOf(o)} option={o} on={keyOf(o) === keyOf(option)} onPick={() => pick(o)} onEnquire={onEnquire && (() => { pick(o); onEnquire(); })} pureVeg={pureVeg} />
            ))}
          </div>
        </div>
      ))}

      <div className="p-3 rounded-3" style={{ background: "#fff8fb", border: "1px solid #fce7f3" }}>
        <h6 className="fw-bold mb-3">Your price for {option.name}</h6>
        <div className="row g-3 mb-3">
          <div className="col-6 col-md-3">
            <label className="form-label fs-13 mb-1" htmlFor="po-guests">Guests</label>
            <input
              id="po-guests" type="number" min="1" className="form-control fs-14"
              value={choice.guests} aria-invalid={!quote.ok} aria-describedby="po-problem"
              onChange={(e) => change({ guests: e.target.value })}
            />
          </div>
          {maxShifts > 1 && (
            <div className="col-6 col-md-3">
              <label className="form-label fs-13 mb-1" htmlFor="po-shifts">Shifts</label>
              <select id="po-shifts" className="form-select fs-14" value={choice.shifts} onChange={(e) => change({ shifts: e.target.value })}>
                {Array.from({ length: maxShifts }, (_, i) => (
                  <option key={i} value={String(i + 1)}>{i + 1}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(conditional.length > 0 || option.outsideCaterer?.allowed || option.outsideDecorator?.allowed) && (
          <div className="mb-3">
            {conditional.map((c, i) => (
              <Tick
                key={c.name} id={`po-charge-${i}`} checked={choice.charges.includes(c.name)}
                onChange={(on) => toggle("charges", c.name, on)}
                label={`${c.name}, ${formatRupees(c.amount)} per shift`} note={`Only when: ${c.condition}`}
              />
            ))}
            {option.outsideCaterer?.allowed && (
              <Tick id="po-caterer" checked={choice.outsideCaterer} onChange={(on) => change({ outsideCaterer: on })} label="We will bring our own caterer" />
            )}
            {option.outsideDecorator?.allowed && (
              <Tick id="po-decorator" checked={choice.outsideDecorator} onChange={(on) => change({ outsideDecorator: on })} label="We will bring our own decorator" />
            )}
          </div>
        )}

        {option.extras.length > 0 && (
          <details className="mb-3">
            <summary className="fs-14 fw-semibold" style={{ cursor: "pointer" }}>
              Add extras{choice.addOns.length ? ` (${choice.addOns.length} added)` : ""}
            </summary>
            <div className="pt-2">
              {option.extras.map((e, i) => (
                <Tick
                  key={`${e.name}-${i}`} id={`po-extra-${i}`} checked={choice.addOns.includes(e.name)}
                  onChange={(on) => toggle("addOns", e.name, on)}
                  label={`${e.name}, ${formatRupees(e.amount)}${unitWords[e.unit]}`} note={e.description}
                />
              ))}
            </div>
          </details>
        )}

        <div id="po-problem" aria-live="polite">
          {quote.ok ? <PriceBreakdown quote={quote} /> : <p className="fs-14 mb-0" style={{ color: "#b42318" }}>{quote.error}</p>}
        </div>

        {table.length > 1 && (
          <details className="mt-3">
            <summary className="fs-14 fw-semibold" style={{ cursor: "pointer" }}>Price by guest count, one shift</summary>
            <div className="d-flex flex-wrap gap-2 pt-2">
              {table.map((row) => (
                <span key={row.guests} className="border rounded px-2 py-1 fs-13 bg-white">
                  {row.guests}: <strong>{formatRupees(row.price)}</strong>
                </span>
              ))}
            </div>
            <p className="fs-12 text-muted mb-0 mt-2">Before shift charges, extras, offers and GST.</p>
          </details>
        )}

        {onEnquire && (
          <button
            type="button" className="btn w-100 mt-3 text-white fw-semibold" style={{ background: PINK }}
            disabled={!quote.ok}
            onClick={() => { onChange?.(choice); onEnquire(); }}
          >
            Send me this price
          </button>
        )}
        <p className="fs-12 text-muted mb-0 mt-2">An estimate, not a final quote. The vendor confirms the price.</p>
      </div>
    </div>
  );
};

export default PriceOptionPicker;
