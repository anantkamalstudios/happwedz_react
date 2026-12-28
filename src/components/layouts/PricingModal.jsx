import React, { useState, useEffect } from "react";
import { Modal, Button, Form, Row, Col, Image } from "react-bootstrap";
import { FaPaperPlane } from "react-icons/fa";
import { useSelector } from "react-redux";
import EventDatePicker from "./DayPicker";
import Swal from "sweetalert2";
import messagesApi from "../../services/api/messagesApi";
import { API_BASE_URL } from "../../config/constants";
import { trackEnquiryConversion } from "../../utils/adConversions";
import { currentAdSource } from "../../utils/adAttribution";
import { eventDay } from "../../utils/eventDay";
import { priceSelection } from "../../utils/priceOptions";
import PriceBreakdown from "./PriceBreakdown";

/**
 * `selection` is the package or venue rental the couple picked on the page, priced
 * from `attributes`; it goes with the enquiry. The server prices it again.
 */
const PricingModal = ({
  show,
  handleClose,
  vendorId,
  availableSlots: propAvailableSlots,
  selection,
  attributes,
  onClearSelection,
}) => {
  const { user, token } = useSelector((state) => state.auth);
  const [vendorDetails, setVendorDetails] = useState(null);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    eventDate: "",
    message: "",
  });

  const picked = selection ? priceSelection(attributes, selection) : null;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (vendorId && show) {
      const fetchVendorDetails = async () => {
        try {
          const response = await fetch(
            `${API_BASE_URL}/vendor-services/${vendorId}`
          );
          const result = await response.json();
          if (result.success) {
            setVendorDetails(result.data);
          }
        } catch (err) {
          console.error("Failed to fetch vendor details:", err);
        }
      };
      fetchVendorDetails();
    } else {
      setVendorDetails(null);
    }
  }, [vendorId, show]);

  const resolvedAvailableSlots =
    (Array.isArray(propAvailableSlots) && propAvailableSlots.length > 0
      ? propAvailableSlots
      : null) ||
    vendorDetails?.available_slots ||
    vendorDetails?.attributes?.available_slots ||
    vendorDetails?.availableSlots ||
    vendorDetails?.attributes?.availableSlots ||
    [];

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        phone: user.phone || "",
      }));
    } else {
      // Reset form if logged out
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        eventDate: "",
        message: "",
      });
    }
  }, [user, show]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // No login needed: couples who are not signed in send it as guests,
    // signed-in couples have their details filled in. The date is optional.
    const filled = (v) => String(v ?? "").trim() !== "";
    const { firstName, lastName, email, phone } = formData;
    if (![firstName, lastName, email, phone].every(filled)) {
      setError("Please fill in your name, email and phone.");
      return;
    }

    // 3. Validate vendorId
    if (!vendorId) {
      console.error("PricingModal Error: vendorId prop is missing.");
      setError("Could not identify the vendor. Please try again.");
      return;
    }

    setSubmitting(true);
    setError(null);

    // 4. Build payload
    const payload = {
      ...formData,
      vendorId: vendorId,
      eventDate: eventDay(formData.eventDate),
      adSource: currentAdSource(),
      ...(picked?.ok ? { selection } : {}),
    };

    try {
      const response = await fetch(
        `${API_BASE_URL}/request-pricing`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Something went wrong.");
      }
      // The enquiry is saved: count it for Google Ads.
      trackEnquiryConversion();
      // Signed-in couples also get a chat thread with the vendor.
      if (token) {
        try {
          const createdRequestId =
            result?.data?.id || result?.request?.id || result?.id || null;
          await messagesApi.createConversation({
            vendorId,
            ...(createdRequestId ? { requestId: createdRequestId } : {}),
          });
        } catch (convErr) {
          // Non-fatal: if conversation already exists or API returns a soft error, we ignore
          console.warn(
            "createConversation warning:",
            convErr?.message || convErr
          );
        }
      }

      Swal.fire({
        icon: "Success",
        text: "Request sent successfully!",
        timer: 1500,
      });
      handleClose();
    } catch (err) {
      setError(err.message);
      console.error("Failed to send pricing request:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pricing-model">
      <Modal show={show} onHide={handleClose} size="lg" centered>
        <Modal.Header closeButton>
          <div className="d-flex align-items-center w-100">
            <div className="d-flex flex-column">
              <h5 className="mb-1">Request Pricing</h5>
              <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>
                Please provide your details below to request pricing from this
                vendor.
              </p>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body>
          <Form onSubmit={handleSubmit} className="custom-form">
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            {picked?.ok && (
              <div className="border rounded-3 p-3 mb-3" style={{ background: "#fff8fb" }}>
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <span className="fw-semibold fs-14">{picked.summary}</span>
                  <button type="button" className="btn btn-link btn-sm p-0 text-nowrap" style={{ width: "auto", flex: "0 0 auto" }} onClick={onClearSelection}>
                    Remove
                  </button>
                </div>
                <PriceBreakdown quote={picked} />
              </div>
            )}

            {/* First/Last Name */}
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>First Name *</Form.Label>
                  <Form.Control
                    type="text"
                    name="firstName"
                    placeholder="John"
                    value={formData.firstName}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Last Name *</Form.Label>
                  <Form.Control
                    type="text"
                    name="lastName"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
            </Row>

            {/* Email / Phone */}
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Email *</Form.Label>
                  <Form.Control
                    type="email"
                    name="email"
                    placeholder="john@example.com"
                    value={formData.email}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Phone *</Form.Label>
                  <Form.Control
                    type="tel"
                    name="phone"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </Form.Group>
              </Col>
            </Row>

            {/* Event Date with Available Slots */}
            <EventDatePicker
              formData={formData}
              setFormData={setFormData}
              availableSlots={resolvedAvailableSlots}
            />

            {/* Message */}
            <Form.Group className="mb-3">
              <Form.Label>Message (Optional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="message"
                placeholder="Tell us about your event requirements..."
                value={formData.message}
                onChange={handleChange}
              />
            </Form.Group>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              className="w-100"
              disabled={submitting}
            >
              {submitting ? (
                "Sending..."
              ) : (
                <>
                  <FaPaperPlane className="me-2" /> Send Request
                </>
              )}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default PricingModal;
