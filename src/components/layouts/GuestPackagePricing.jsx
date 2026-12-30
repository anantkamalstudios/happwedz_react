import React, { useMemo, useState } from "react";
import {
  MAX_EVENT_DAYS,
  filledTiers,
  formatRupees,
  hasGuestPricing,
  normaliseGuestPricing,
  normaliseOffers,
  quoteForGuests,
  readAmount,
  slabLabel,
} from "../../utils/guestPricing";
import { priceOptions } from "../../utils/priceOptions";
import FormattedText from "../common/FormattedText";
import ReadMore from "../common/ReadMore";
import PriceOptionPicker from "./PriceOptionPicker";

/**
 * Shows what a vendor charges: the price for each guest-count slab, a small
 * estimate calculator, any offers, and the vendor's own packages, extras and
 * exclusions. Renders nothing when the vendor has filled none of it in.
 */
const GuestPackagePricing = ({ attributes, onSelectionChange, onEnquire }) => {
  const attrs = attributes || {};
  const conditionForExtra = (item) => {
    const explicit = String(item?.condition || "").trim();
    if (explicit) return explicit;
    const words = `${item?.name || ""} ${item?.description || ""}`;
    return /\b(?:ac|air[- ]?conditioning)\b/i.test(words) && /\b(?:charge|fee|banquet)\b/i.test(words)
      ? "Morning function in the AC hall"
      : "";
  };

  const pricing = useMemo(
    () => normaliseGuestPricing(attrs.guest_pricing),
    [attrs.guest_pricing]
  );
  const offers = useMemo(
    () => normaliseOffers(attrs.discount_offers),
    [attrs.discount_offers]
  );
  // Packages with their own guest pricing, and the venue on rent. Once a package
  // is priced that way it carries its own charges and extras, so the venue-wide
  // table and lists would only show a second, different total.
  const options = useMemo(() => priceOptions(attributes), [attributes]);
  const pricedPackages = options.filter((o) => o.type === "package");
  const ownPrices = pricedPackages.length > 0;
  const tiers = useMemo(() => (ownPrices ? [] : filledTiers(pricing)), [ownPrices, pricing]);

  const packages = Array.isArray(attrs.packages)
    ? attrs.packages.filter(
        (p, i) =>
          p &&
          (p.name || p.price || p.description) &&
          !pricedPackages.some((o) => o.index === i)
      )
    : [];
  const essentialExtras = !ownPrices && Array.isArray(attrs.essential_extras)
    ? attrs.essential_extras.filter((e) => e && (e.name || e.amount))
    : [];
  const optionalExtras = !ownPrices && Array.isArray(attrs.optional_extras)
    ? attrs.optional_extras.filter((e) => e && (e.name || e.amount))
    : [];
  const exclusions = typeof attrs.exclusions === "string" ? attrs.exclusions : "";

  const [guests, setGuests] = useState(() =>
    tiers.length ? String(tiers[0].guests) : "200"
  );
  const [days, setDays] = useState("1");

  // Essential extras belong IN the figure - they are the charges a couple has
  // no choice about. Optional ones are passed through so they can be shown
  // beside the total as add-ons rather than folded into it.
  const quote = hasGuestPricing(pricing)
    ? quoteForGuests(pricing, offers, guests, days, {
        essential: essentialExtras,
        optional: optionalExtras,
      })
    : null;

  const dayChoices = Array.from(
    { length: Math.min(MAX_EVENT_DAYS, pricing.maxDays || 1) },
    (_, i) => i + 1
  );

  const nothingToShow =
    !options.length &&
    !tiers.length &&
    !packages.length &&
    !essentialExtras.length &&
    !optionalExtras.length &&
    !exclusions.trim();
  if (nothingToShow) return null;

  const cardStyle = {
    borderRadius: 14,
    border: "1px solid #eef2f6",
    background: "#fff",
  };

  const renderExtras = (title, items) =>
    items.length > 0 && (
      <div className="mt-4">
        <h5 className="fw-semibold text-dark fs-16 mb-2">{title}</h5>
        <ul className="list-unstyled mb-0">
          {items.map((item, index) => (
            <li
              className="d-flex justify-content-between align-items-start gap-3 py-2 border-bottom"
              key={`${title}-${index}`}
            >
              <span className="fs-14">
                <span className="fw-semibold text-dark">
                  {item.name || "Extra"}
                </span>
                {item.description && (
                  <span className="d-block text-secondary fs-13">
                    {item.description}
                  </span>
                )}
                {conditionForExtra(item) && (
                  <span className="d-block text-secondary fs-12">
                    Only when: {conditionForExtra(item)}
                  </span>
                )}
              </span>
              {readAmount(item.amount) !== null && (
                <span className="fs-14 fw-semibold text-nowrap">
                  {formatRupees(item.amount)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="mb-4">
      {options.length > 0 && (
        <div className="mb-3">
          <PriceOptionPicker attributes={attrs} onChange={onSelectionChange} onEnquire={onEnquire} />
          {ownPrices && pricing.note && (
            <ReadMore height={110}><FormattedText text={pricing.note} className="text-secondary fs-13 mt-3 mb-0" /></ReadMore>
          )}
        </div>
      )}
      {tiers.length > 0 && (
        <div className="p-3 p-md-4" style={cardStyle}>
          <h5 className="fw-bold fs-18 mb-1">Price by guest count</h5>
          <p className="text-secondary fs-13 mb-3">
            {pricing.mode === "per_plate"
              ? "Prices below are per guest."
              : "Prices below are the full package price for that guest count."}
            {pricing.multiplyByDays &&
              " Each extra day or shift is charged again."}
          </p>

          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th className="fs-14 fw-semibold text-secondary">
                    Guest count
                  </th>
                  <th className="fs-14 fw-semibold text-secondary text-end">
                    {pricing.mode === "per_plate" ? "Per guest" : "Package price"}
                  </th>
                  {pricing.mode === "per_plate" && (
                    <th className="fs-14 fw-semibold text-secondary text-end">
                      For one day / shift
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {tiers.map((tier) => (
                  <tr key={`row-${tier.guests}`}>
                    <td className="fs-14">{slabLabel(tier.guests)}</td>
                    <td className="fs-14 text-end fw-semibold">
                      {formatRupees(tier.price)}
                    </td>
                    {pricing.mode === "per_plate" && (
                      <td className="fs-14 text-end">
                        {formatRupees(
                          (readAmount(tier.price) || 0) * Number(tier.guests)
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pricing.note && (
            <ReadMore height={110}><FormattedText text={pricing.note} className="text-secondary fs-13 mt-3 mb-0" /></ReadMore>
          )}

          {offers.length > 0 && (
            <div className="mt-3 d-flex flex-wrap gap-2">
              {offers.map((offer, index) => (
                <span
                  key={`offer-${index}`}
                  className="badge px-3 py-2 fs-13 fw-semibold"
                  style={{ background: "#e8f7ee", color: "#1b7a43" }}
                >
                  {offer.label}
                  {offer.type === "flat"
                    ? ` — ${formatRupees(offer.value)} off`
                    : ` — ${readAmount(offer.value) || 0}% off`}
                </span>
              ))}
            </div>
          )}

          {/* Estimate calculator */}
          <div
            className="mt-4 p-3 rounded-3"
            style={{ background: "#fff8fb", border: "1px solid #fce7f3" }}
          >
            <h6 className="fw-bold mb-3">Get an estimate</h6>
            <div className="row g-3 align-items-end">
              <div className="col-6 col-md-3">
                <label className="form-label fs-13 mb-1" htmlFor="gp-guests">
                  Your guest count
                </label>
                <input
                  id="gp-guests"
                  type="number"
                  min="1"
                  className="form-control fs-14"
                  value={guests}
                  onChange={(e) => setGuests(e.target.value)}
                />
              </div>
              {pricing.multiplyByDays && dayChoices.length > 1 && (
                <div className="col-6 col-md-3">
                  <label className="form-label fs-13 mb-1" htmlFor="gp-days">
                    Days / shifts
                  </label>
                  <select
                    id="gp-days"
                    className="form-select fs-14"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                  >
                    {dayChoices.map((n) => (
                      <option key={`day-${n}`} value={String(n)}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {quote ? (
              <div className="mt-3">
                <p className="fs-13 text-secondary mb-1">
                  Based on <strong>{slabLabel(quote.tier.guests)}</strong>
                  {Number(quote.guestCount) > Number(quote.tier.guests) &&
                    " — the largest slab this vendor has priced"}
                </p>
                <p className="fs-14 mb-1">
                  One day / shift: {formatRupees(quote.perDay)}
                </p>
                {quote.extraDays > 0 && (
                  <p className="fs-14 mb-1">
                    {quote.extraDays} extra day
                    {quote.extraDays > 1 ? "s" : ""}:{" "}
                    {formatRupees(quote.extraDaysTotal)}
                    {quote.extraDayDiscount > 0 &&
                      ` (${quote.extraDayDiscount}% off)`}
                  </p>
                )}
                {quote.essentialExtras.map((extra, i) => (
                  <p className="fs-14 mb-1" key={`ee-${i}`}>
                    {extra.name || "Essential extra"}:{" "}
                    {formatRupees(extra.amount)}
                  </p>
                ))}
                {quote.essentialExtrasTotal > 0 && (
                  <p className="fs-14 mb-1 pt-1 border-top">
                    Net price: {formatRupees(quote.netSubtotal)}
                  </p>
                )}
                {quote.discount > 0 && (
                  <p className="fs-14 mb-1" style={{ color: "#1b7a43" }}>
                    {quote.offer?.label || "Discount"}: −
                    {formatRupees(quote.discount)}
                  </p>
                )}
                <p
                  className="fs-20 fw-bold mb-1"
                  style={{ color: "#ed1173" }}
                >
                  {quote.discount > 0 ? "You pay" : "Net price"}:{" "}
                  {formatRupees(quote.total)}
                </p>
                {quote.optionalExtras.length > 0 && (
                  <p className="fs-12 text-muted mb-1">
                    Add-ons available on top:{" "}
                    {quote.optionalExtras
                      .map((e) => `${e.name} ${formatRupees(e.amount)}`)
                      .join(", ")}
                  </p>
                )}
                <p className="fs-12 text-muted mb-0">
                  An estimate, not a final quote. Send an enquiry to confirm.
                </p>
              </div>
            ) : (
              <p className="fs-14 text-muted mt-3 mb-0">
                Enter a guest count to see an estimate.
              </p>
            )}
          </div>
        </div>
      )}

      {(packages.length > 0 ||
        essentialExtras.length > 0 ||
        optionalExtras.length > 0 ||
        exclusions.trim()) && (
        <div className="p-3 p-md-4 mt-3" style={cardStyle}>
          {packages.length > 0 && (
            <>
              <h5 className="fw-bold fs-18 mb-3">{ownPrices ? "Other packages" : "Packages"}</h5>
              <div className="row g-3">
                {packages.map((item, index) => (
                  <div className="col-md-6" key={`package-${index}`}>
                    <div
                      className="h-100 p-3 rounded-3"
                      style={{ border: "1px solid #eef2f6" }}
                    >
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <span className="fw-semibold text-dark fs-15">
                          {item.name || `Package ${index + 1}`}
                        </span>
                        {readAmount(item.price) !== null && (
                          <span
                            className="fw-bold fs-15 text-nowrap"
                            style={{ color: "#ed1173" }}
                          >
                            {formatRupees(item.price)}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <ReadMore height={120}><FormattedText text={item.description} className="text-secondary fs-13 mb-0" /></ReadMore>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {renderExtras("Essential extras", essentialExtras)}
          {renderExtras("Optional extras", optionalExtras)}

          {exclusions.trim() && (
            <div className="mt-4">
              <h5 className="fw-semibold text-dark fs-16 mb-2">
                Not included
              </h5>
              <ReadMore height={150}><FormattedText text={exclusions} className="text-secondary fs-14 mb-0" /></ReadMore>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GuestPackagePricing;
