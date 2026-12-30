import React, { useMemo, useState } from "react";
import { normaliseGuestPricing } from "../../../../utils/guestPricing";
import { priceOptions, priceSelection } from "../../../../utils/priceOptions";

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const keyOf = (option) => `${option.type}:${option.id}`;
const toggle = (names, name) => (names.includes(name) ? names.filter((n) => n !== name) : [...names, name]);

/**
 * "Fill from a package": the vendor picks one of their storefront packages or
 * venue rentals and a guest count, and the quotation gets every line at the
 * storefront's prices. Starts from what the couple chose in their enquiry.
 */
const PackageFiller = ({ attributes, chosen, replaces, onFill }) => {
  const options = useMemo(() => priceOptions(attributes), [attributes]);
  const [key, setKey] = useState(() => {
    const match = options.find((o) => o.type === chosen?.type && (o.id === chosen.id || o.name === chosen.name));
    return match ? keyOf(match) : "";
  });
  const [guests, setGuests] = useState(String(chosen?.guests || ""));
  const [shifts, setShifts] = useState(String(chosen?.shifts || 1));
  const [charges, setCharges] = useState(chosen?.charges || []);
  const [addOns, setAddOns] = useState(chosen?.addOns || []);
  const [outsideCaterer, setOutsideCaterer] = useState(Boolean(chosen?.outsideCaterer));
  const [outsideDecorator, setOutsideDecorator] = useState(Boolean(chosen?.outsideDecorator));
  const [filled, setFilled] = useState(false);

  if (!options.length) return null;

  const option = options.find((o) => keyOf(o) === key);
  const maxShifts = normaliseGuestPricing(attributes?.guest_pricing).maxDays || 1;
  const quote = option
    ? priceSelection(attributes, { type: option.type, id: option.id, name: option.name, guests, shifts, charges, addOns, outsideCaterer, outsideDecorator })
    : null;
  const change = (set) => (value) => {
    set(value);
    setFilled(false);
  };

  const pick = (nextKey) => {
    const next = options.find((o) => keyOf(o) === nextKey);
    change(setKey)(nextKey);
    setCharges([]);
    setAddOns([]);
    setOutsideCaterer(false);
    setOutsideDecorator(false);
    if (next?.guestsIncluded && !guests) setGuests(String(next.guestsIncluded));
  };

  const ticks = option
    ? [
        ...option.chargesPerShift
          .filter((c) => c.condition)
          .map((c) => ({ id: `c-${c.name}`, label: `${c.name} (${c.condition}), ${inr(c.amount)} per shift`, on: charges.includes(c.name), flip: () => change(setCharges)(toggle(charges, c.name)) })),
        ...option.extras.map((e) => ({ id: `e-${e.name}`, label: `${e.name}, ${inr(e.amount)}${e.unit === "event" ? "" : ` per ${e.unit}`}`, on: addOns.includes(e.name), flip: () => change(setAddOns)(toggle(addOns, e.name)) })),
        option.outsideCaterer?.allowed && { id: "caterer", label: `Outside caterer, ${inr(option.outsideCaterer.charge)}`, on: outsideCaterer, flip: () => change(setOutsideCaterer)(!outsideCaterer) },
        option.outsideDecorator?.allowed && { id: "decorator", label: `Outside decorator, ${inr(option.outsideDecorator.charge)}`, on: outsideDecorator, flip: () => change(setOutsideDecorator)(!outsideDecorator) },
      ].filter(Boolean)
    : [];

  return (
    <section className="crm-package-filler" aria-label="Fill from a package">
      <div className="crm-grid-3">
        <div className="crm-field">
          <label className="crm-label" htmlFor="quote-package">Fill from a package</label>
          <select id="quote-package" className="crm-input" value={key} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose a package or venue rent</option>
            {options.map((o) => (
              <option key={keyOf(o)} value={keyOf(o)}>
                {o.type === "package" ? o.name : `${o.name} (venue rent)`}
              </option>
            ))}
          </select>
        </div>
        {option && (
          <div className="crm-field">
            <label className="crm-label" htmlFor="quote-guests">Guests</label>
            <input id="quote-guests" className="crm-input" type="number" min="1" inputMode="numeric" value={guests} onChange={(e) => change(setGuests)(e.target.value)} />
          </div>
        )}
        {option && maxShifts > 1 && (
          <div className="crm-field">
            <label className="crm-label" htmlFor="quote-shifts">Shifts</label>
            <select id="quote-shifts" className="crm-input" value={shifts} onChange={(e) => change(setShifts)(e.target.value)}>
              {Array.from({ length: maxShifts }, (_, i) => (
                <option key={i + 1} value={i + 1}>{i + 1}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      {ticks.length > 0 && (
        <div className="crm-package-ticks">
          {ticks.map((t) => (
            <label key={t.id}>
              <input type="checkbox" checked={t.on} onChange={t.flip} /> {t.label}
            </label>
          ))}
        </div>
      )}
      {option && (
        <div className="crm-package-total">
          <span role="status">
            {quote.ok ? (
              <>
                <strong>{inr(quote.beforeGst)}</strong> before GST
                {quote.offer ? `, after ${quote.offer.label}` : ""}
              </>
            ) : (
              quote.error
            )}
          </span>
          <button
            type="button"
            className="crm-btn"
            disabled={!quote.ok}
            onClick={() => {
              onFill(quote);
              setFilled(true);
            }}
          >
            {filled ? "Filled below" : replaces ? "Replace the lines below" : "Fill the lines below"}
          </button>
        </div>
      )}
    </section>
  );
};

export default PackageFiller;
