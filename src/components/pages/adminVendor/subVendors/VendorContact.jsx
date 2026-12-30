import React from "react";
import { useStorefrontSave } from "../storefront/StorefrontSaveContext";
import { googleRatingProblem } from "../../../../utils/googleRating";

const defaultContact = {
  contactName: "",
  phone: "",
  altPhone: "",
  email: "",
  website: "",
  whatsappNumber: "",
  inquiryEmail: "",
};

const VendorContact = ({ formData, setFormData, onSave }) => {
  // Saved from the shared save bar (Storefront).
  useStorefrontSave({ save: () => onSave?.() });

  const contact = formData.contact || defaultContact;

  const google = formData.googleRating || {};
  const googleProblem = googleRatingProblem(google);
  const changeGoogle = (field, value) =>
    setFormData((prev) => ({ ...prev, googleRating: { ...(prev.googleRating || {}), [field]: value } }));

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      contact: {
        ...((prev && prev.contact) || {}),
        [field]: value,
      },
    }));
  };

  return (
    <div className="my-5">
      <div className="p-3 border rounded bg-white">
        <h4 className="mb-3 fw-bold">Contact Details</h4>
        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">
              Contact Person *
            </label>
            <input
              type="text"
              className="form-control fs-14"
              value={contact.contactName}
              onChange={(e) => handleInputChange("contactName", e.target.value)}
              placeholder="Enter contact person name"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">
              Primary Phone *
            </label>
            <input
              type="tel"
              className="form-control fs-14"
              value={contact.phone}
              onChange={(e) => handleInputChange("phone", e.target.value)}
              placeholder="Enter primary phone number"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">
              Alternative Phone
            </label>
            <input
              type="tel"
              className="form-control fs-14"
              value={contact.altPhone}
              onChange={(e) => handleInputChange("altPhone", e.target.value)}
              placeholder="Enter alternative phone number"
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">
              WhatsApp Number
            </label>
            <input
              type="tel"
              className="form-control fs-14"
              value={contact.whatsappNumber}
              onChange={(e) =>
                handleInputChange("whatsappNumber", e.target.value)
              }
              placeholder="Enter WhatsApp number"
            />
          </div>
          {/* <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">Email *</label>
            <input
              type="email"
              className="form-control fs-14"
              value={contact.email}
              onChange={(e) => handleInputChange("email", e.target.value)}
              placeholder="Enter email address"
            />
          </div> */}
          {/* <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16">Inquiry Email</label>
            <input
              type="email"
              className="form-control fs-14"
              value={contact.inquiryEmail}
              onChange={(e) =>
                handleInputChange("inquiryEmail", e.target.value)
              }
              placeholder="Enter inquiry email"
            />
          </div> */}
          {/* <div className="col-12 mb-3">
            <label className="form-label fw-semibold fs-16">Website</label>
            <input
              type="url"
              className="form-control fs-14"
              value={contact.website}
              onChange={(e) => handleInputChange("website", e.target.value)}
              placeholder="https://your-website.com"
            />
          </div> */}
        </div>
      </div>

      <div className="p-3 border rounded bg-white" style={{ marginTop: 24 }}>
        <h4 className="mb-1 fw-bold">Google rating (optional)</h4>
        <p className="text-muted fs-14 mb-3">
          Shows your Google rating on your public page, with a link so couples can check it. Open your business in
          Google Maps, copy the rating and the number of reviews, then press Share and copy the link.
        </p>
        <div className="row">
          <div className="col-6 col-md-3 mb-3">
            <label className="form-label fw-semibold fs-16" htmlFor="google-rating">Rating</label>
            <input id="google-rating" type="number" min="1" max="5" step="0.1" inputMode="decimal" className="form-control fs-14"
              value={google.rating || ""} onChange={(e) => changeGoogle("rating", e.target.value)} placeholder="4.8" />
          </div>
          <div className="col-6 col-md-3 mb-3">
            <label className="form-label fw-semibold fs-16" htmlFor="google-reviews">Number of reviews</label>
            <input id="google-reviews" type="text" inputMode="numeric" className="form-control fs-14"
              value={google.reviews || ""} onChange={(e) => changeGoogle("reviews", e.target.value)} placeholder="1303" />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label fw-semibold fs-16" htmlFor="google-link">Google Maps link</label>
            <input id="google-link" type="url" className="form-control fs-14"
              value={google.url || ""} onChange={(e) => changeGoogle("url", e.target.value)} placeholder="https://maps.app.goo.gl/..." />
          </div>
        </div>
        {googleProblem && <p className="fs-14 mb-0" role="status" style={{ color: "#b42318" }}>{googleProblem}</p>}
      </div>
    </div>
  );
};

export default VendorContact;
