import React, { useRef, useState } from "react";
import { BsFiletypePdf, BsImage, BsXCircleFill } from "react-icons/bs";
import { MdOutlineUploadFile } from "react-icons/md";
import {
  MAX_EVENT_DAYS,
  emptyGuestPricing,
  formatRupees,
  hasGuestPricing,
  normaliseGuestPricing,
  quoteForGuests,
  slabLabel,
} from "../../../../utils/guestPricing";
import { useStorefrontSave } from "../storefront/StorefrontSaveContext";
import { GstField, PackagesEditor, RentalsEditor } from "./PriceOptionsEditor";
import { isPureVeg } from "../../../../utils/foodServed";
import { priceOptions } from "../../../../utils/priceOptions";

const VendorPricing = ({
  formData,
  setFormData,
  onSave,
  onShowSuccess,
  vendorTypeName,
  isVenue = false,
  isCaterer = false,
  galleryPhotos = [],
}) => {
  // Saved from the shared save bar (Storefront).
  useStorefrontSave({ save: () => handleSave() });

  const fileInputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [previewGuests, setPreviewGuests] = useState("200");
  const [previewDays, setPreviewDays] = useState("1");

  const handleNestedInputChange = (subSection, field, value) => {
    setFormData((prev) => ({
      ...prev,
      [subSection]: {
        ...(prev[subSection] || {}),
        [field]: value,
      },
    }));
  };

  const pricingModel = formData.pricingModel || "";
  const packages = Array.isArray(formData.packages)
    ? formData.packages
    : formData.packageDetails && Object.keys(formData.packageDetails).length
      ? [formData.packageDetails]
      : [];
  const packagesPriced = (isVenue || isCaterer) && priceOptions({ packages }).length > 0;
  const essentialExtras = Array.isArray(formData.essentialExtras) ? formData.essentialExtras : [];
  const optionalExtras = Array.isArray(formData.optionalExtras) ? formData.optionalExtras : [];
  const addButtonStyle = {
    flex: "0 0 auto",
    width: "auto",
    whiteSpace: "nowrap",
    padding: "6px 12px",
  };

  const updateExtra = (field, index, key, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: (prev[field] || []).map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));
  };

  const addExtra = (field) => {
    setFormData((prev) => ({
      ...prev,
      [field]: [...(prev[field] || []), { name: "", description: "", amount: "" }],
    }));
  };

  const removeExtra = (field, index) => {
    setFormData((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const addPackage = () => {
    setFormData((prev) => ({
      ...prev,
      packages: [...(prev.packages || []), { name: "", price: "", description: "" }],
    }));
  };

  const updatePackage = (index, key, value) => {
    setFormData((prev) => ({
      ...prev,
      packages: (prev.packages || []).map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));
  };

  const removePackage = (index) => {
    setFormData((prev) => ({
      ...prev,
      packages: (prev.packages || []).filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  // ─── Guest-count packages ───
  const guestPricing = normaliseGuestPricing(formData.guestPricing);
  const discountOffers = Array.isArray(formData.discountOffers)
    ? formData.discountOffers
    : [];

  const setGuestPricing = (key, value) =>
    setFormData((prev) => ({
      ...prev,
      guestPricing: {
        ...normaliseGuestPricing(prev.guestPricing),
        [key]: value,
      },
    }));

  const setTierPrice = (guests, value) =>
    setFormData((prev) => {
      const current = normaliseGuestPricing(prev.guestPricing);
      return {
        ...prev,
        guestPricing: {
          ...current,
          tiers: current.tiers.map((tier) =>
            Number(tier.guests) === Number(guests)
              ? { ...tier, price: value }
              : tier
          ),
        },
      };
    });

  const clearGuestPricing = () =>
    setFormData((prev) => ({ ...prev, guestPricing: emptyGuestPricing() }));

  const addOffer = () =>
    setFormData((prev) => ({
      ...prev,
      discountOffers: [
        ...(Array.isArray(prev.discountOffers) ? prev.discountOffers : []),
        { label: "", type: "percent", value: "", minGuests: "", minDays: "" },
      ],
    }));

  const updateOffer = (index, key, value) =>
    setFormData((prev) => ({
      ...prev,
      discountOffers: (Array.isArray(prev.discountOffers)
        ? prev.discountOffers
        : []
      ).map((offer, i) => (i === index ? { ...offer, [key]: value } : offer)),
    }));

  const removeOffer = (index) =>
    setFormData((prev) => ({
      ...prev,
      discountOffers: (Array.isArray(prev.discountOffers)
        ? prev.discountOffers
        : []
      ).filter((_, i) => i !== index),
    }));

  // Live preview of what a couple would be quoted
  // Essential extras are part of the figure, so the vendor's own preview has
  // to include them - otherwise they price against a number no couple is ever
  // shown and are surprised by the gap later.
  const previewQuote = hasGuestPricing(guestPricing)
    ? quoteForGuests(guestPricing, discountOffers, previewGuests, previewDays, {
        essential: essentialExtras,
        optional: optionalExtras,
      })
    : null;

  const renderExtras = (field, title, items, buttonLabel) => (
    <div className="col-12 mb-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <label className="form-label fs-16 fw-semibold mb-0">{title}</label>
        <button type="button" className="btn btn-outline-primary btn-sm" style={addButtonStyle} onClick={() => addExtra(field)}>
          + {buttonLabel}
        </button>
      </div>
      {items.length === 0 && <p className="text-muted fs-14">No items added.</p>}
      {items.map((item, index) => (
        <div className="border rounded p-3 mb-2" key={`${field}-${index}`}>
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <label className="form-label fs-14">Name</label>
              <input className="form-control fs-14" value={item.name || ""} onChange={(e) => updateExtra(field, index, "name", e.target.value)} placeholder="e.g. Extra hour" />
            </div>
            <div className="col-md-5">
              <label className="form-label fs-14">Description</label>
              <input className="form-control fs-14" value={item.description || ""} onChange={(e) => updateExtra(field, index, "description", e.target.value)} placeholder="Describe this charge" />
            </div>
            <div className="col-md-2">
              <label className="form-label fs-14">Amount</label>
              <input type="number" min="0" className="form-control fs-14" value={item.amount || ""} onChange={(e) => updateExtra(field, index, "amount", e.target.value)} placeholder="INR" />
            </div>
            <div className="col-md-1">
              <button type="button" className="btn btn-outline-danger btn-sm w-100" onClick={() => removeExtra(field, index)} aria-label={`Remove ${title.toLowerCase()} item`}>×</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  // Compress an image File using canvas → returns base64 JPEG (≤ ~80 KB)
  const compressImage = (file) =>
    new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        const MAX = 600; // max dimension in px
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          if (width > height) { height = Math.round((height * MAX) / width); width = MAX; }
          else { width = Math.round((width * MAX) / height); height = MAX; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = objectUrl;
    });

  // Handle file picked via input or drag-drop
  const handleFileSelect = async (file) => {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isPdf = file.type === "application/pdf";
    if (!isImage && !isPdf) return;

    if (isPdf) {
      // A PDF is too big to squeeze into base64 in the attributes blob the way images
      // are, so it is kept as a real File and uploaded with the save. It used to be
      // dropped here - the filename was shown, the file was discarded, and nothing
      // told the vendor their rate card had never been stored.
      setFormData((prev) => ({
        ...prev,
        pricingBrochureBase64: null,
        pricingFilePreview: null,
        pricingFileType: "pdf",
        pricingFileName: file.name,
        pricingFile: file,
      }));
      return;
    }

    // Images: compress to stay well under the DB column limit (~80 KB base64)
    const compressed = await compressImage(file);
    setFormData((prev) => ({
      ...prev,
      pricingBrochureBase64: compressed,
      pricingFilePreview: compressed,
      pricingFileType: "image",
      pricingFileName: file.name,
      pricingFile: null,
    }));
  };

  const handleRemoveFile = () => {
    setFormData((prev) => ({
      ...prev,
      pricingFile: null,
      pricingBrochureBase64: null,
      pricingFilePreview: null,
      pricingFileType: null,
      pricingFileName: null,
    }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSave = async () => {
    if (onSave) await onSave();
    if (onShowSuccess) onShowSuccess();
  };

  return (
    <div className="my-5">
      <div className="p-3 border rounded bg-white">
        <h4 className="mb-3 fw-bold">Pricing & Packages</h4>
        <div className="row">
          {/* Starting Price */}
          <div className="col-md-4 mb-3">
            <label className="form-label fs-16 fw-semibold">
              Starting Price
            </label>
            <input
              type="number"
              className="form-control fs-14"
              value={formData.startingPrice || ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  startingPrice: e.target.value,
                }))
              }
              placeholder="Enter starting price"
            />
          </div>

          <div className="col-md-4 mb-3">
            <label className="form-label fs-16 fw-semibold">How is pricing decided?</label>
            <select
              className="form-select fs-14"
              value={pricingModel}
              onChange={(e) => setFormData((prev) => ({ ...prev, pricingModel: e.target.value }))}
            >
              <option value="">Select pricing type</option>
              <option value="fixed">Fixed Price</option>
              <option value="variable">Variable Price</option>
            </select>
          </div>

          {/* Price Range */}
          <div className="col-md-6 mb-3">
            <label className="form-label fs-16 fw-semibold">Price Range</label>
            <div className="d-flex gap-2">
              <input
                type="number"
                className="form-control fs-14"
                value={formData.priceRange?.min || ""}
                onChange={(e) =>
                  handleNestedInputChange("priceRange", "min", e.target.value)
                }
                placeholder="Min"
              />
              <span className="d-flex align-items-center">-</span>
              <input
                type="number"
                className="form-control fs-14"
                value={formData.priceRange?.max || ""}
                onChange={(e) =>
                  handleNestedInputChange("priceRange", "max", e.target.value)
                }
                placeholder="Max"
              />
            </div>
          </div>

          {/* Photo Package Price */}
          {(vendorTypeName === "Photographers" ||
            vendorTypeName === "Pre Wedding Shoot") && (
            <>
              <div className="col-md-6 mb-3">
                <label className="form-label fs-16 fw-semibold">
                  Photo Package Price
                </label>
                <input
                  type="number"
                  className="form-control fs-14"
                  value={formData.photo_package_price || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      photo_package_price: e.target.value,
                    }))
                  }
                  placeholder="e.g. 24000"
                />
              </div>

              {/* Photo + Video Package Price */}
              <div className="col-md-6 mb-3">
                <label className="form-label fs-16 fw-semibold">
                  Photo + Video Package Price
                </label>
                <input
                  type="number"
                  className="form-control fs-14"
                  value={formData.photo_video_package_price || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      photo_video_package_price: e.target.value,
                    }))
                  }
                  placeholder="e.g. 40000"
                />
              </div>
            </>
          )}

          {/* ─── Price by guest count ─── */}
          <div className="col-12 mb-4">
            <div className="border rounded p-3">
              <div className="d-flex justify-content-between align-items-start mb-2 flex-wrap gap-2">
                <div>
                  <h5 className="fw-bold mb-1">Price by guest count</h5>
                  <p className="text-muted fs-13 mb-0">
                    Fill in only the guest counts you cater for. Leave the rest
                    blank. Couples see the price for the slab that fits their
                    guest list.
                  </p>
                  {packagesPriced && (
                    <p className="mb-0 mt-1" style={{ color: "#8a5a00", fontSize: 13 }}>
                      Your packages below have their own guest prices, so
                      couples see those instead of this table.
                    </p>
                  )}
                </div>
                {hasGuestPricing(guestPricing) && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    style={addButtonStyle}
                    onClick={clearGuestPricing}
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-4">
                  <label className="form-label fs-14">
                    What does the price below mean?
                  </label>
                  <select
                    className="form-select fs-14"
                    value={guestPricing.mode}
                    onChange={(e) => setGuestPricing("mode", e.target.value)}
                  >
                    <option value="per_plate">
                      Price per guest (per plate)
                    </option>
                    <option value="package">
                      One package price for the whole slab
                    </option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fs-14">
                    How many days / shifts can you cover?
                  </label>
                  <select
                    className="form-select fs-14"
                    value={String(guestPricing.maxDays)}
                    onChange={(e) =>
                      setGuestPricing("maxDays", Number(e.target.value))
                    }
                  >
                    {Array.from({ length: MAX_EVENT_DAYS }, (_, i) => i + 1).map(
                      (n) => (
                        <option key={`days-${n}`} value={String(n)}>
                          {n === 1 ? "1 day / shift" : `Up to ${n} days / shifts`}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label fs-14">
                    Discount on each extra day (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="form-control fs-14"
                    value={guestPricing.extraDayDiscountPercent}
                    onChange={(e) =>
                      setGuestPricing("extraDayDiscountPercent", e.target.value)
                    }
                    placeholder="e.g. 10 — leave blank for none"
                  />
                </div>
                <div className="col-12">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="guest-pricing-multiply-days"
                      checked={guestPricing.multiplyByDays}
                      onChange={(e) =>
                        setGuestPricing("multiplyByDays", e.target.checked)
                      }
                    />
                    <label
                      className="form-check-label fs-14"
                      htmlFor="guest-pricing-multiply-days"
                    >
                      The price above is for one day / shift — charge again for
                      each extra day
                    </label>
                  </div>
                </div>
              </div>

              <div className="row g-2">
                {guestPricing.tiers.map((tier) => (
                  <div className="col-md-6 col-lg-4" key={`slab-${tier.guests}`}>
                    <label className="form-label fs-14 mb-1">
                      {slabLabel(tier.guests)}
                    </label>
                    <div className="input-group">
                      <span className="input-group-text fs-14">₹</span>
                      <input
                        type="number"
                        min="0"
                        className="form-control fs-14"
                        value={tier.price}
                        onChange={(e) =>
                          setTierPrice(tier.guests, e.target.value)
                        }
                        placeholder={
                          guestPricing.mode === "per_plate"
                            ? "per guest"
                            : "total for this slab"
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3">
                <label className="form-label fs-14">
                  Anything couples should know about these prices
                </label>
                <textarea
                  className="form-control fs-14"
                  rows={2}
                  value={guestPricing.note}
                  onChange={(e) => setGuestPricing("note", e.target.value)}
                  placeholder="e.g. Prices include GST. Final guest count to be confirmed 7 days before the event."
                />
              </div>

              {/* ─── Discount offers ─── */}
              <div className="mt-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <label className="form-label fs-16 fw-semibold mb-0">
                      Discount offers
                    </label>
                    <p className="text-muted fs-13 mb-0">
                      Couples automatically see the best offer they qualify for.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    style={addButtonStyle}
                    onClick={addOffer}
                  >
                    + Add offer
                  </button>
                </div>
                {discountOffers.length === 0 && (
                  <p className="text-muted fs-14 mb-0">No offers added.</p>
                )}
                {discountOffers.map((offer, index) => (
                  <div className="border rounded p-3 mb-2" key={`offer-${index}`}>
                    <div className="row g-2 align-items-end">
                      <div className="col-md-4">
                        <label className="form-label fs-14">Offer name</label>
                        <input
                          className="form-control fs-14"
                          value={offer.label || ""}
                          onChange={(e) =>
                            updateOffer(index, "label", e.target.value)
                          }
                          placeholder="e.g. Early bird offer"
                        />
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fs-14">Discount type</label>
                        <select
                          className="form-select fs-14"
                          value={offer.type === "flat" ? "flat" : "percent"}
                          onChange={(e) =>
                            updateOffer(index, "type", e.target.value)
                          }
                        >
                          <option value="percent">Percent off</option>
                          <option value="flat">Flat amount off</option>
                        </select>
                      </div>
                      <div className="col-md-2">
                        <label className="form-label fs-14">
                          {offer.type === "flat" ? "₹ off" : "% off"}
                        </label>
                        <input
                          type="number"
                          min="0"
                          className="form-control fs-14"
                          value={offer.value || ""}
                          onChange={(e) =>
                            updateOffer(index, "value", e.target.value)
                          }
                          placeholder={offer.type === "flat" ? "5000" : "10"}
                        />
                      </div>
                      <div className="col-md-2">
                        <label className="form-label fs-14">Min guests</label>
                        <input
                          type="number"
                          min="0"
                          className="form-control fs-14"
                          value={offer.minGuests || ""}
                          onChange={(e) =>
                            updateOffer(index, "minGuests", e.target.value)
                          }
                          placeholder="Any"
                        />
                      </div>
                      <div className="col-md-1">
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm w-100"
                          onClick={() => removeOffer(index)}
                          aria-label="Remove offer"
                        >
                          ×
                        </button>
                      </div>
                      <div className="col-md-3">
                        <label className="form-label fs-14">
                          Min days / shifts
                        </label>
                        <input
                          type="number"
                          min="1"
                          max={MAX_EVENT_DAYS}
                          className="form-control fs-14"
                          value={offer.minDays || ""}
                          onChange={(e) =>
                            updateOffer(index, "minDays", e.target.value)
                          }
                          placeholder="Any"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ─── Live preview ─── */}
              {previewQuote && !packagesPriced && (
                <div
                  className="mt-4 p-3 rounded"
                  style={{ background: "#fff8fb", border: "1px solid #fce7f3" }}
                >
                  <h6 className="fw-bold mb-2">
                    What a couple will see
                  </h6>
                  <div className="row g-2 align-items-end mb-3">
                    <div className="col-6 col-md-3">
                      <label className="form-label fs-14 mb-1">Guests</label>
                      <input
                        type="number"
                        min="1"
                        className="form-control fs-14"
                        value={previewGuests}
                        onChange={(e) => setPreviewGuests(e.target.value)}
                      />
                    </div>
                    <div className="col-6 col-md-3">
                      <label className="form-label fs-14 mb-1">
                        Days / shifts
                      </label>
                      <select
                        className="form-select fs-14"
                        value={previewDays}
                        onChange={(e) => setPreviewDays(e.target.value)}
                        disabled={!guestPricing.multiplyByDays}
                      >
                        {Array.from(
                          { length: guestPricing.maxDays },
                          (_, i) => i + 1
                        ).map((n) => (
                          <option key={`preview-days-${n}`} value={String(n)}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="fs-14 mb-1">
                    Slab used: <strong>{slabLabel(previewQuote.tier.guests)}</strong>
                    {guestPricing.mode === "per_plate" && (
                      <>
                        {" "}
                        — {formatRupees(previewQuote.tier.price)} ×{" "}
                        {previewQuote.guestCount} guests
                      </>
                    )}
                  </p>
                  <p className="fs-14 mb-1">
                    One day / shift: {formatRupees(previewQuote.perDay)}
                  </p>
                  {previewQuote.extraDays > 0 && (
                    <p className="fs-14 mb-1">
                      {previewQuote.extraDays} extra day
                      {previewQuote.extraDays > 1 ? "s" : ""}:{" "}
                      {formatRupees(previewQuote.extraDaysTotal)}
                      {previewQuote.extraDayDiscount > 0 &&
                        ` (${previewQuote.extraDayDiscount}% off)`}
                    </p>
                  )}
                  {previewQuote.essentialExtras.map((extra, i) => (
                    <p className="fs-14 mb-1" key={`pv-ee-${i}`}>
                      {extra.name || "Essential extra"}:{" "}
                      {formatRupees(extra.amount)}
                    </p>
                  ))}
                  {previewQuote.essentialExtrasTotal > 0 && (
                    <p className="fs-14 mb-1 pt-1 border-top">
                      Net price: {formatRupees(previewQuote.netSubtotal)}
                    </p>
                  )}
                  {previewQuote.discount > 0 && (
                    <p className="fs-14 mb-1 text-success">
                      {previewQuote.offer?.label || "Discount"}: −
                      {formatRupees(previewQuote.discount)}
                    </p>
                  )}
                  <p className="fs-18 fw-bold mb-0" style={{ color: "#ed1173" }}>
                    {previewQuote.discount > 0 ? "Couple pays" : "Net price"}:{" "}
                    {formatRupees(previewQuote.total)}
                  </p>
                  {previewQuote.optionalExtras.length > 0 && (
                    <p className="fs-12 text-muted mt-1 mb-0">
                      Optional add-ons are offered on top and are not in this
                      figure.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ─── Pricing Description ─── */}
          <div className="col-12 mb-3">
            {(isVenue || isCaterer) && (
              <PackagesEditor formData={formData} setFormData={setFormData} galleryPhotos={galleryPhotos} />
            )}
            {isVenue && (
              <RentalsEditor formData={formData} setFormData={setFormData} pureVeg={isPureVeg(formData.attributes)} />
            )}
            {(isVenue || isCaterer) && <GstField formData={formData} setFormData={setFormData} />}
            {!(isVenue || isCaterer) && (
            <div className="mb-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Packages</h5>
                <button type="button" className="btn btn-outline-primary btn-sm" style={addButtonStyle} onClick={addPackage}>+ Add package</button>
              </div>
              {packages.length === 0 && <p className="text-muted fs-14">No packages added.</p>}
              {packages.map((item, index) => (
                <div className="border rounded p-3 mb-3" key={`package-${index}`}>
                  <div className="row g-3 align-items-end">
                    <div className="col-md-3">
                      <label className="form-label fs-14">Package Name</label>
                      <input className="form-control fs-14" value={item.name || ""} onChange={(e) => updatePackage(index, "name", e.target.value)} placeholder="e.g. Gold Package" />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fs-14" htmlFor={`package-style-${index}`}>How grand is it?</label>
                      <select id={`package-style-${index}`} className="form-select fs-14" title="Your WhatsApp salesperson uses this to suggest one package." value={item.style || ""} onChange={(e) => updatePackage(index, "style", Number(e.target.value) || undefined)}>
                        <option value="">Choose…</option>
                        <option value="1">Simple and elegant</option>
                        <option value="2">Grander</option>
                        <option value="3">The grandest</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label fs-14">Package Price</label>
                      <input type="number" min="0" className="form-control fs-14" value={item.price || ""} onChange={(e) => updatePackage(index, "price", e.target.value)} placeholder="Enter package price" />
                    </div>
                    <div className="col-md-3 text-md-end">
                      <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => removePackage(index)}>Remove package</button>
                    </div>
                    <div className="col-12">
                      <label className="form-label fs-14">Package Description / Inclusions</label>
                      <textarea className="form-control fs-14" rows={3} value={item.description || ""} onChange={(e) => updatePackage(index, "description", e.target.value)} placeholder="Describe what this package includes" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}
            {renderExtras("essentialExtras", "Essential Extras", essentialExtras, "Add essential extra")}
            {renderExtras("optionalExtras", "Optional Extras", optionalExtras, "Add optional extra")}
            <label className="form-label fs-16 fw-semibold">
              Pricing Description
            </label>
            <textarea
              className="form-control fs-14"
              rows={4}
              value={formData.pricingDescription || ""}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  pricingDescription: e.target.value,
                }))
              }
              placeholder="Describe your packages, inclusions, taxes, payment terms, cancellation policy, etc."
            />
            <label className="form-label fs-16 fw-semibold mt-3">Exclusions</label>
            <textarea
              className="form-control fs-14"
              rows={3}
              value={formData.exclusions || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, exclusions: e.target.value }))}
              placeholder="Mention what is not included in the package"
            />
          </div>

          {/* ─── PDF / Image Upload ─── */}
          <div className="col-12 mb-3">
            <label className="form-label fs-16 fw-semibold">
              Pricing Brochure{" "}
              <span className="text-muted fw-normal fs-13">
                (PDF or Image)
              </span>
            </label>

            {/* Drop Zone */}
            {!formData.pricingFileName && (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFileSelect(e.dataTransfer.files[0]);
                }}
                style={{
                  border: `2px dashed ${dragOver ? "#ed1173" : "#f9a8c9"}`,
                  borderRadius: 12,
                  padding: "28px 16px",
                  textAlign: "center",
                  cursor: "pointer",
                  background: dragOver ? "#fff0f6" : "#fdfafa",
                  transition: "all 0.2s ease",
                }}
              >
                <MdOutlineUploadFile
                  size={36}
                  color="#ed1173"
                  style={{ marginBottom: 8 }}
                />
                <p className="mb-1 fw-semibold fs-14" style={{ color: "#333" }}>
                  Drag & drop or{" "}
                  <span style={{ color: "#ed1173", textDecoration: "underline" }}>
                    click to browse
                  </span>
                </p>
                <p className="mb-0 text-muted" style={{ fontSize: 12 }}>
                  Images (JPG, PNG, WEBP) saved to server · PDFs shown here only
                </p>
              </div>
            )}

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/*"
              className="d-none"
              onChange={(e) => handleFileSelect(e.target.files[0])}
            />

            {/* Preview after upload */}
            {formData.pricingFileName && (
              <div
                style={{
                  marginTop: 12,
                  border: "1px solid #fce7f3",
                  borderRadius: 12,
                  padding: "12px 16px",
                  background: "#fff8fb",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                {formData.pricingFileType === "image" ? (
                  <img
                    src={formData.pricingFilePreview}
                    alt="Pricing brochure preview"
                    style={{
                      width: 80,
                      height: 80,
                      objectFit: "cover",
                      borderRadius: 8,
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 8,
                      background: "#fce7f3",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <BsFiletypePdf size={28} color="#ed1173" />
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    className="mb-0 fw-semibold fs-14"
                    style={{
                      color: "#333",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {formData.pricingFileName}
                  </p>
                  <span
                    className="badge mt-1"
                    style={{
                      background: "#fce7f3",
                      color: "#ed1173",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {formData.pricingFileType === "pdf" ? "PDF" : "Image"}
                  </span>
                  {formData.pricingFileType === "pdf" && (
                    <p className="mb-0 mt-1" style={{ fontSize: 11, color: "#999" }}>
                      PDF selected — visible this session only.
                      Upload an image to save permanently.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleRemoveFile}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 4,
                    color: "#aaa",
                    flexShrink: 0,
                  }}
                  title="Remove file"
                >
                  <BsXCircleFill size={20} />
                </button>
              </div>
            )}

            {/* Show existing URL if loaded from server */}
            {!formData.pricingFile && formData.pricingBrochureUrl && (
              <div className="mt-2">
                <a
                  href={formData.pricingBrochureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fs-13"
                  style={{ color: "#ed1173" }}
                >
                  {formData.pricingBrochureUrl.endsWith(".pdf")
                    ? "📄 View current PDF"
                    : "🖼️ View current image"}
                </a>
                <span
                  className="ms-2 text-muted fs-13"
                  style={{ cursor: "pointer" }}
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      pricingBrochureUrl: null,
                    }))
                  }
                >
                  (Replace)
                </span>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default VendorPricing;
