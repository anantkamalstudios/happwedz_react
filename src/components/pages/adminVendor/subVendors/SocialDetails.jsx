import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { vendorsApi } from "../../../../services/api/vendorAuthApi";
import { setVendor } from "../../../../redux/vendorAuthSlice";
import {
  FaFacebookF,
  FaInstagram,
  FaXTwitter,
  FaPinterestP,
} from "react-icons/fa6";
import "bootstrap/dist/css/bootstrap.min.css";
import { isValidWebsite } from "../../../../utils/vendorValidation";

const Globe = () => <i className="fa-solid fa-globe" aria-hidden="true"></i>;

// Each link field, with the site it should point at (null = any website).
const LINKS = [
  { key: "facebook_link", label: "Facebook", Icon: FaFacebookF, tone: "bg-primary", site: "facebook.com", placeholder: "https://facebook.com/yourpage" },
  { key: "instagram_link", label: "Instagram", Icon: FaInstagram, tone: "bg-danger", site: "instagram.com", placeholder: "https://instagram.com/yourprofile" },
  { key: "website", label: "Website", Icon: Globe, tone: "bg-primary", site: null, placeholder: "https://yourwebsite.com" },
  { key: "twitter_link", label: "X (Twitter)", Icon: FaXTwitter, tone: "bg-dark", site: ["x.com", "twitter.com"], placeholder: "https://x.com/yourhandle" },
  { key: "pinterest_link", label: "Pinterest", Icon: FaPinterestP, tone: "bg-danger", site: "pinterest.com", placeholder: "https://pinterest.com/yourprofile" },
];

/** Error for one link, or null. Empty is fine: every link is optional. */
function linkError(link, value) {
  const v = String(value || "").trim();
  if (!v) return null;
  if (!isValidWebsite(v)) return "This doesn't look like a working link. Check the spelling, e.g. https://yourwebsite.com";
  if (link.site) {
    const sites = [].concat(link.site);
    let host = "";
    try {
      host = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.toLowerCase();
    } catch {
      /* already caught above */
    }
    if (!sites.some((site) => host === site || host.endsWith(`.${site}`))) {
      return `This should be a ${sites[0]} link.`;
    }
  }
  return null;
}


export default function SocialDetails({
  formData,
  setFormData,
  onSave,
  onShowSuccess,
}) {
  const { vendor } = useSelector((state) => state.vendorAuth || {});
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");

  const handleChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      attributes: { ...(prev?.attributes || {}), [name]: value },
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const getValue = (key) => {
    // Prefer formData (user edits), then vendor (saved data), then empty
    return formData?.attributes?.[key] || vendor?.[key] || "";
  };

  const checkLink = (link) => setErrors((prev) => ({ ...prev, [link.key]: linkError(link, getValue(link.key)) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError("");
    const found = Object.fromEntries(LINKS.map((l) => [l.key, linkError(l, getValue(l.key))]));
    setErrors(found);
    const first = LINKS.find((l) => found[l.key]);
    if (first) {
      document.getElementById(`social-${first.key}`)?.focus();
      return;
    }

    setLoading(true);
    try {
      // 1. Update Vendor Auth (Redux + DB) to keep business details in sync
      // Construct full payload similar to BusinessDetails to ensure no data loss
      const payload = {
        businessName: vendor?.businessName || "",
        email: vendor?.email || "",
        phone: vendor?.phone || "",
        city: vendor?.city || "",
        state: vendor?.state || null,
        zip: vendor?.zip || null,
        firstName: vendor?.firstName || null,
        lastName: vendor?.lastName || null,
        vendor_type_id: vendor?.vendor_type_id
          ? Number(vendor.vendor_type_id)
          : null,
        years_in_business: vendor?.years_in_business
          ? Number(vendor.years_in_business)
          : null,
        // Social links from current form state (via getValue)
        ...Object.fromEntries(LINKS.map((l) => [l.key, String(getValue(l.key)).trim()])),
      };

      if (vendor?.id) {
        await vendorsApi.updateVendor(vendor.id, payload);
        // Fetch fresh data to ensure Redux has the latest state without extra messages
        const freshVendor = await vendorsApi.getVendorById(vendor.id);
        if (freshVendor) {
          dispatch(setVendor(freshVendor));
        }
      }

      // 2. Update Vendor Service (Storefront) via parent handler
      // if (onSave) await onSave();
      if (onShowSuccess) onShowSuccess();
    } catch (err) {
      // It used to report success even when this failed.
      console.error("Error saving social links:", err);
      setSaveError(
        err?.response?.data?.message || "Your links could not be saved. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-4">
      <h4 className="mb-3">Add Your Professional Links</h4>
      <form className="row g-3" onSubmit={handleSubmit} noValidate>
        {LINKS.map((link) => {
          const id = `social-${link.key}`;
          const error = errors[link.key];
          return (
            <div className="col-md-6" key={link.key}>
              <label htmlFor={id} className="form-label fs-16">
                {link.label}
              </label>
              <div className={`input-group${error ? " has-validation" : ""}`}>
                <span className={`input-group-text ${link.tone} text-white`}>
                  <link.Icon />
                </span>
                <input
                  id={id}
                  type="url"
                  inputMode="url"
                  className={`form-control fs-14${error ? " is-invalid" : ""}`}
                  placeholder={link.placeholder}
                  value={getValue(link.key)}
                  onChange={(e) => handleChange(link.key, e.target.value)}
                  onBlur={() => checkLink(link)}
                  aria-invalid={!!error || undefined}
                  aria-describedby={error ? `${id}-error` : undefined}
                />
                {error && (
                  <div id={`${id}-error`} className="invalid-feedback">
                    {error}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {saveError && (
          <div className="col-12">
            <div className="alert alert-danger py-2 mb-0 fs-14" role="alert">
              {saveError}
            </div>
          </div>
        )}

        {/* Save button */}
        <div className="col-12">
          <button
            type="submit"
            className="btn fs-14"
            disabled={loading}
            style={{
              backgroundColor: "#e83e8c",
              color: "white",
              border: "none",
            }}
          >
            {loading ? "Saving..." : "Save Links"}
          </button>
        </div>
      </form>
    </div>
  );
}
