import React, { useId } from "react";
import { formatRupees, readAmount } from "../../../../utils/guestPricing";
import { GST_RATES, extraUnit, guestTable, priceOptions } from "../../../../utils/priceOptions";
import { CATERING_COUNTS, newPackage, newRental } from "../../../../utils/priceOptionsForm";

/**
 * Pricing & Packages: each package with its own prices, inclusions, charges and
 * extras, and the venue on rent. Saved with the rest of the tab.
 */

const smallButton = { flex: "0 0 auto", width: "auto", whiteSpace: "nowrap", padding: "6px 12px" };

const Field = ({ label, help, className = "col-md-4", children }) => {
  const id = useId();
  return (
    <div className={className}>
      <label className="form-label fs-14" htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id, className: `${children.type === "select" ? "form-select" : "form-control"} fs-14` })}
      {help && <div className="form-text fs-12">{help}</div>}
    </div>
  );
};

const Check = ({ label, checked, onChange }) => {
  const id = useId();
  return (
    <div className="form-check">
      <input id={id} type="checkbox" className="form-check-input" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor={id} className="form-check-label fs-14">{label}</label>
    </div>
  );
};

const Section = ({ title, children }) => (
  <details className="border-top pt-2 mt-3">
    <summary className="fw-semibold fs-14 py-1" style={{ cursor: "pointer" }}>{title}</summary>
    <div className="row g-3 pt-2">{children}</div>
  </details>
);

/** Rows of { name, amount, … }: per-shift charges (with a condition) or extras (with a unit). */
const AmountRows = ({ rows, kind, onChange }) => {
  const update = (index, key, value) => onChange(rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)));
  return (
    <div className="col-12">
      {rows.map((row, index) => (
        <div className="row g-2 mb-2 align-items-end" key={index}>
          <Field label="Name" className="col-md-4">
            <input value={row.name || ""} onChange={(e) => update(index, "name", e.target.value)} placeholder={kind === "charges" ? "e.g. Cleaning" : "e.g. Haldi setup"} />
          </Field>
          <Field label="Amount (₹)" className="col-md-2 col-6">
            <input type="number" min="0" value={row.amount || ""} onChange={(e) => update(index, "amount", e.target.value)} />
          </Field>
          {kind === "charges" ? (
            <Field label="Only when (optional)" className="col-md-4">
              <input value={row.condition || ""} onChange={(e) => update(index, "condition", e.target.value)} placeholder="e.g. Morning function in the AC hall" />
            </Field>
          ) : (
            <Field label="Charged" className="col-md-4 col-6">
              <select value={extraUnit(row)} onChange={(e) => update(index, "unit", e.target.value)}>
                <option value="event">Once</option>
                <option value="guest">Per guest</option>
                <option value="shift">Per shift</option>
              </select>
            </Field>
          )}
          <div className="col-md-2">
            <button type="button" className="btn btn-outline-danger btn-sm" style={smallButton} aria-label={`Remove ${row.name || "row"}`} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
              Remove
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="btn btn-outline-primary btn-sm" style={smallButton} onClick={() => onChange([...rows, { name: "", amount: "" }])}>
        + Add {kind === "charges" ? "charge" : "extra"}
      </button>
    </div>
  );
};

/** A package uses the venue-wide list until the vendor gives it its own. */
const OwnOrVenueRows = ({ own, venue, kind, onChange }) => {
  const word = kind === "charges" ? "Essential Extras" : "Optional Extras";
  if (own !== undefined) {
    return (
      <>
        {kind === "charges" && (
          <p className="col-12 text-muted fs-13 mb-0">
            Added for every shift. Fill in “Only when” if a charge does not always apply: couples then tick it themselves.
          </p>
        )}
        <AmountRows rows={own} kind={kind} onChange={onChange} />
        <div className="col-12">
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onChange(undefined)}>
            Use the venue’s {word} instead
          </button>
        </div>
      </>
    );
  }
  return (
    <div className="col-12">
      <p className="text-muted fs-13 mb-2">
        {venue.length
          ? `Uses your ${word}: ${venue.map((v) => `${v.name} ${formatRupees(v.amount)}`).join(", ")}.`
          : `Uses your ${word}, which are empty.`}
      </p>
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        style={smallButton}
        onClick={() => onChange(venue.map((v) => ({ ...v })))}
      >
        Set {kind === "charges" ? "charges" : "extras"} for this package
      </button>
    </div>
  );
};

const PhotoPicker = ({ photos, picked, onChange }) => (
  <div className="col-12">
    <p className="form-label fs-14 mb-1">Decoration photos</p>
    {photos.length === 0 ? (
      <p className="text-muted fs-13 mb-0">Add photos in the Photos tab first, then pick them here.</p>
    ) : (
      <div className="d-flex flex-wrap gap-2" style={{ maxHeight: 220, overflowY: "auto" }}>
        {photos.map((url, index) => {
          const on = picked.includes(url);
          return (
            <button
              type="button"
              key={url}
              aria-pressed={on}
              aria-label={`Photo ${index + 1}`}
              onClick={() => onChange(on ? picked.filter((p) => p !== url) : [...picked, url])}
              className="p-0 rounded"
              style={{ width: 84, height: 64, overflow: "hidden", border: on ? "3px solid #ed1173" : "1px solid #dee2e6", background: "#fff", flex: "0 0 auto" }}
            >
              <img src={url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: on ? 1 : 0.75 }} />
            </button>
          );
        })}
      </div>
    )}
    {picked.length > 0 && <div className="form-text fs-12">{picked.length} picked</div>}
  </div>
);

const useList = (formData, setFormData, field) => {
  const list = Array.isArray(formData[field]) ? formData[field] : [];
  const change = (work) => setFormData((prev) => ({ ...prev, [field]: work(Array.isArray(prev[field]) ? prev[field] : []) }));
  return {
    list,
    add: (item) => change((items) => [...items, item]),
    remove: (index) => change((items) => items.filter((_, i) => i !== index)),
    patch: (index, partial) => change((items) => items.map((item, i) => (i === index ? { ...item, ...partial } : item))),
  };
};

const Heading = ({ title, help, button, onAdd }) => (
  <div className="d-flex justify-content-between align-items-start mb-3 gap-2 flex-wrap">
    <div>
      <h5 className="fw-bold mb-1">{title}</h5>
      <p className="text-muted fs-13 mb-0">{help}</p>
    </div>
    <button type="button" className="btn btn-outline-primary btn-sm" style={smallButton} onClick={onAdd}>{button}</button>
  </div>
);

export const PackagesEditor = ({ formData, setFormData, galleryPhotos = [] }) => {
  const { list, add, remove, patch } = useList(formData, setFormData, "packages");
  const essentials = (formData.essentialExtras || []).filter((e) => e?.name);
  const optionals = (formData.optionalExtras || []).filter((e) => e?.name);

  return (
    <div className="mb-4">
      <Heading
        title="Packages"
        help="Give the price, the guests it includes and the price per extra guest. Couples can then pick the package and see the total."
        button="+ Add package"
        onAdd={() => add(newPackage())}
      />
      {list.length === 0 && <p className="text-muted fs-14">No packages added.</p>}
      {list.map((item, index) => {
        const set = (partial) => patch(index, partial);
        const setIn = (key, field, value) => set({ [key]: { ...(item[key] || {}), [field]: value } });
        const priced = priceOptions({ packages: [item] })[0];
        const table = priced ? guestTable(priced) : [];
        const needsGuests = readAmount(item.price) !== null && !priced;
        return (
          <div className="border rounded p-3 mb-3" key={item.id || `package-${index}`}>
            <div className="row g-3">
              <Field label="Package name" className="col-md-8">
                <input value={item.name || ""} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Gold Package" />
              </Field>
              <div className="col-md-4 text-md-end align-self-end">
                <button type="button" className="btn btn-outline-danger btn-sm" style={smallButton} onClick={() => remove(index)}>Remove package</button>
              </div>
              <Field label="Package price (₹)">
                <input type="number" min="0" value={item.price || ""} onChange={(e) => set({ price: e.target.value })} placeholder="e.g. 399999" />
              </Field>
              <Field label="Guests included">
                <input type="number" min="0" value={item.guestsIncluded || ""} onChange={(e) => set({ guestsIncluded: e.target.value })} placeholder="e.g. 100" />
              </Field>
              <Field label="Price per extra guest (₹)">
                <input type="number" min="0" value={item.extraGuestPrice || ""} onChange={(e) => set({ extraGuestPrice: e.target.value })} placeholder="e.g. 550" />
              </Field>
              <Field label="How grand is it?" help="Your WhatsApp salesperson uses this to suggest one package.">
                <select value={item.style || ""} onChange={(e) => set({ style: Number(e.target.value) || undefined })}>
                  <option value="">Choose…</option>
                  <option value="1">Simple and elegant</option>
                  <option value="2">Grander</option>
                  <option value="3">The grandest</option>
                </select>
              </Field>
              {needsGuests && (
                <p className="col-12 mb-0" style={{ color: "#8a5a00", fontSize: 13 }}>
                  Fill in “Guests included” so couples can pick this package and see its total.
                </p>
              )}
              <Field label="Description" className="col-12">
                <textarea rows={3} value={item.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="Describe what this package includes" />
              </Field>
            </div>

            <Section title="Decoration">
              <Field label="Style" className="col-md-6">
                <input value={item.decor?.style || ""} onChange={(e) => setIn("decor", "style", e.target.value)} placeholder="e.g. Royal floral" />
              </Field>
              <Field label="Level" className="col-md-6">
                <input value={item.decor?.level || ""} onChange={(e) => setIn("decor", "level", e.target.value)} placeholder="e.g. Premium" />
              </Field>
              <PhotoPicker photos={galleryPhotos} picked={item.decor?.photos || []} onChange={(photos) => setIn("decor", "photos", photos)} />
            </Section>

            <Section title="Food and rooms">
              {CATERING_COUNTS.map(([key, label]) => (
                <Field label={label} className="col-md-2 col-6" key={key}>
                  <input type="number" min="0" value={item.catering?.[key] || ""} onChange={(e) => setIn("catering", key, e.target.value)} />
                </Field>
              ))}
              <Field label="Rooms" className="col-md-2 col-6">
                <input type="number" min="0" value={item.rooms || ""} onChange={(e) => set({ rooms: e.target.value })} />
              </Field>
            </Section>

            <Section title="Sound, lighting and furniture">
              {[["sound", "Sound", "e.g. DJ with 4 speakers"], ["lighting", "Lighting", "e.g. Stage and entrance lights"], ["furniture", "Furniture and quality", "e.g. Banquet chairs with covers"]].map(([key, label, example]) => (
                <Field label={label} key={key}>
                  <input value={item.inclusions?.[key] || ""} onChange={(e) => setIn("inclusions", key, e.target.value)} placeholder={example} />
                </Field>
              ))}
            </Section>

            <Section title="Charges for each shift">
              <OwnOrVenueRows own={item.charges} venue={essentials} kind="charges" onChange={(charges) => set({ charges })} />
            </Section>
            <Section title="Extras couples can add">
              <OwnOrVenueRows own={item.extras} venue={optionals} kind="extras" onChange={(extras) => set({ extras })} />
            </Section>

            <Section title="Offers and more shifts">
              <Field label="Discount on 2nd and later shifts (%)" className="col-md-6" help="Leave blank to use the extra day or shift discount set above.">
                <input type="number" min="0" max="100" value={item.extraShiftDiscount ?? ""} onChange={(e) => set({ extraShiftDiscount: e.target.value })} />
              </Field>
              <div className="col-md-6 align-self-center">
                <Check label="My discount offers apply to this package" checked={item.applyOffers !== false} onChange={(on) => set({ applyOffers: on })} />
              </div>
            </Section>

            {table.length > 1 && (
              <Section title="Price by guest count (worked out for you)">
                <div className="col-12 d-flex flex-wrap gap-2">
                  {table.map((row) => (
                    <span key={row.guests} className="border rounded px-2 py-1 fs-13">
                      {row.guests} guests: <strong>{formatRupees(row.price)}</strong>
                    </span>
                  ))}
                </div>
              </Section>
            )}
          </div>
        );
      })}
    </div>
  );
};

export const RentalsEditor = ({ formData, setFormData, pureVeg }) => {
  const { list, add, remove, patch } = useList(formData, setFormData, "rentalOptions");
  return (
    <div className="mb-4">
      <Heading
        title="Venue on rent"
        help="For couples who want only the venue, with their own caterer or decorator. Add as many options as you need."
        button="+ Add rent option"
        onAdd={() => add(newRental())}
      />
      {list.length === 0 && <p className="text-muted fs-14">No rent options added.</p>}
      {list.map((item, index) => {
        const set = (partial) => patch(index, partial);
        const outside = (key, partial) => set({ [key]: { ...(item[key] || {}), ...partial } });
        return (
          <div className="border rounded p-3 mb-3" key={item.id || `rent-${index}`}>
            <div className="row g-3">
              <Field label="Option name" className="col-md-8">
                <input value={item.name || ""} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Lawn only" />
              </Field>
              <div className="col-md-4 text-md-end align-self-end">
                <button type="button" className="btn btn-outline-danger btn-sm" style={smallButton} onClick={() => remove(index)}>Remove option</button>
              </div>
              <Field label="Price per shift (₹)">
                <input type="number" min="0" value={item.price || ""} onChange={(e) => set({ price: e.target.value })} />
              </Field>
              <Field label="Maximum guests" help="Couples cannot pick more than this.">
                <input type="number" min="0" value={item.maxGuests || ""} onChange={(e) => set({ maxGuests: e.target.value })} />
              </Field>
              <Field label="Refundable deposit (₹)" help="Shown separately, not in the total.">
                <input type="number" min="0" value={item.deposit || ""} onChange={(e) => set({ deposit: e.target.value })} />
              </Field>
              <Field label="Areas included" className="col-md-6">
                <input value={item.areas || ""} onChange={(e) => set({ areas: e.target.value })} placeholder="e.g. Lawn, stage, 2 rooms, parking" />
              </Field>
              <Field label="Start time" className="col-md-3 col-6">
                <input type="time" value={item.startTime || ""} onChange={(e) => set({ startTime: e.target.value })} />
              </Field>
              <Field label="End time" className="col-md-3 col-6">
                <input type="time" value={item.endTime || ""} onChange={(e) => set({ endTime: e.target.value })} />
              </Field>
              <Field label="What is included" className="col-12">
                <textarea rows={2} value={item.inclusions || ""} onChange={(e) => set({ inclusions: e.target.value })} placeholder="e.g. Chairs, tables, basic lighting, power backup" />
              </Field>
              {[["outsideCaterer", "Outside caterer allowed"], ["outsideDecorator", "Outside decorator allowed"]].map(([key, label]) => (
                <div className="col-md-6" key={key}>
                  <Check label={label} checked={Boolean(item[key]?.allowed)} onChange={(allowed) => outside(key, { allowed })} />
                  {item[key]?.allowed && (
                    <Field label="Charge (₹)" className="mt-2" help="Leave blank if there is no charge.">
                      <input type="number" min="0" value={item[key]?.charge || ""} onChange={(e) => outside(key, { charge: e.target.value })} />
                    </Field>
                  )}
                </div>
              ))}
              {pureVeg && item.outsideCaterer?.allowed && (
                <p className="col-12 text-muted fs-13 mb-0">
                  Couples are told that outside caterers must serve only pure veg food.
                </p>
              )}
            </div>
            <Section title="Charges for each shift">
              <AmountRows rows={item.charges || []} kind="charges" onChange={(charges) => set({ charges })} />
            </Section>
            <Section title="Offers and more shifts">
              <Field label="Discount on 2nd and later shifts (%)" className="col-md-6">
                <input type="number" min="0" max="100" value={item.extraShiftDiscount ?? ""} onChange={(e) => set({ extraShiftDiscount: e.target.value })} />
              </Field>
              <div className="col-md-6 align-self-center">
                <Check label="My discount offers apply to this option" checked={item.applyOffers === true} onChange={(on) => set({ applyOffers: on })} />
              </div>
            </Section>
          </div>
        );
      })}
    </div>
  );
};

export const GstField = ({ formData, setFormData }) => (
  <div className="row mb-4">
    <Field label="GST on your prices" className="col-md-5" help="Offers come off first, then GST is added. Leave it as “Not set” if you want to confirm it yourself.">
      <select value={formData.gstPercent ?? ""} onChange={(e) => setFormData((prev) => ({ ...prev, gstPercent: e.target.value }))}>
        <option value="">Not set</option>
        {GST_RATES.map((rate) => (
          <option key={rate} value={String(rate)}>{rate === 0 ? "No GST" : `${rate}%`}</option>
        ))}
      </select>
    </Field>
  </div>
);
