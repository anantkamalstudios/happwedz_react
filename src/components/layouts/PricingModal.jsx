import React, { useState, useEffect } from "react";
import { Modal, Button, Form, Row, Col } from "react-bootstrap";
import { FaCalendarCheck, FaCheckCircle, FaPaperPlane, FaPhoneAlt, FaWhatsapp } from "react-icons/fa";
import { useSelector } from "react-redux";
import EventDatePicker from "./DayPicker";
import messagesApi from "../../services/api/messagesApi";
import { API_BASE_URL } from "../../config/constants";
import { trackContactTap, trackEnquiryConversion } from "../../utils/adConversions";
import { currentAdSource } from "../../utils/adAttribution";
import { eventDay } from "../../utils/eventDay";
import { priceOptions, priceSelection } from "../../utils/priceOptions";
import PriceBreakdown from "./PriceBreakdown";
import { fetchVendorListing } from "../../utils/vendorListing";
import { isVenueListing } from "../../utils/venueListing";
import { checkEnquiryPhone } from "../../utils/enquiryPhone";
import { rememberEnquiry } from "../../utils/enquiryNudge";
import { VISIT_TIMES, visitRange, visitText, visitTimeLabel } from "../../utils/venueVisit";
import { telHref, vendorPhone, vendorWhatsapp, whatsappHref } from "../../utils/vendorPhone";

const EMPTY_FORM = { name: "", email: "", phone: "", eventDate: "", message: "" };
const PINK = "#ed1173";

const nameOf = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || "";
const optionKey = (option) => `${option.type}:${option.id}`;

/**
 * The enquiry form, one short step at a time:
 *   plan     package, guests and event date
 *   contact  name and WhatsApp number
 *   visit    "Book a free venue visit": day, time, name and number
 *   done     what was sent, with call, WhatsApp and (for a venue) a visit
 *
 * `selection` is the package or venue rental already picked on the page; it goes
 * with the enquiry and the server prices it again. `startWith` is "price" or "visit".
 */
const PricingModal = ({
  show,
  handleClose,
  vendorId,
  availableSlots: propAvailableSlots,
  selection,
  attributes,
  listing,
  startWith = "price",
}) => {
  const { user, token } = useSelector((state) => state.auth);
  const [vendorDetails, setVendorDetails] = useState(null);
  const [step, setStep] = useState("plan");
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [choice, setChoice] = useState(null);
  const [guests, setGuests] = useState("");
  const [visit, setVisit] = useState({ date: "", time: "" });
  const [sent, setSent] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    // The listing page already has it; the other pages know only the vendor.
    setVendorDetails(listing || null);
    if (vendorId && show && !listing) {
      fetchVendorListing(vendorId).then((found) => live && setVendorDetails(found));
    }
    return () => {
      live = false;
    };
  }, [vendorId, show, listing]);

  // A fresh form each time it opens; signed-in couples find their details filled in.
  useEffect(() => {
    if (!show) return;
    setStep(startWith === "visit" ? "visit" : "plan");
    setFormData({ ...EMPTY_FORM, name: nameOf(user), email: user?.email || "", phone: user?.phone || "" });
    setChoice(selection || null);
    setGuests(selection?.guests ? String(selection.guests) : "");
    setVisit({ date: "", time: "" });
    setSent(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, startWith, user]);

  const attrs = attributes || vendorDetails?.attributes;
  const options = priceOptions(attrs);
  const venue = isVenueListing(vendorDetails);
  const vendorName = attrs?.name || attrs?.Name || vendorDetails?.vendor?.businessName || "the vendor";
  const fullChoice = choice && { ...choice, guests: guests || "" };
  const picked = fullChoice ? priceSelection(attrs, fullChoice) : null;
  const range = visitRange();

  const availableSlots =
    [propAvailableSlots, vendorDetails?.available_slots, attrs?.available_slots, vendorDetails?.availableSlots, attrs?.availableSlots]
      .find((slots) => Array.isArray(slots) && slots.length) || [];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const pickOption = (key) => {
    const option = options.find((o) => optionKey(o) === key);
    setError(null);
    setChoice(option ? { type: option.type, id: option.id, name: option.name, shifts: "1", charges: [], addOns: [] } : null);
    if (option && !guests && option.guestsIncluded) setGuests(String(option.guestsIncluded));
  };

  const toContact = (e) => {
    e.preventDefault();
    if (picked && !picked.ok) {
      setError(picked.error);
      return;
    }
    setError(null);
    setStep("contact");
  };

  /** Name, number and what they want, or null with the problem shown. */
  const readPayload = (forVisit) => {
    const problem = (message) => {
      setError(message);
      return null;
    };
    if (!vendorId) return problem("Could not identify the vendor. Please try again.");
    if (forVisit && !(visit.date && visit.time)) return problem("Please choose a day and a time.");
    if (forVisit && (visit.date < range.min || visit.date > range.max)) return problem("Please choose a day from tomorrow, within the next 3 months.");
    const name = formData.name.trim().replace(/\s+/g, " ");
    if (!name) return problem("Please enter your name.");
    const phone = checkEnquiryPhone(formData.phone);
    if (!phone.ok) return problem(phone.error);

    const [firstName, ...rest] = name.split(" ");
    // Said in words when no package carries it.
    const guestCount = !picked?.ok && Number(guests) > 0 ? `Guests: ${Number(guests)}` : "";
    return {
      firstName,
      lastName: rest.join(" "),
      email: formData.email.trim() || null,
      phone: phone.phone,
      message: guestCount,
      vendorId,
      eventDate: eventDay(formData.eventDate),
      adSource: currentAdSource(),
      ...(picked?.ok ? { selection: fullChoice } : {}),
      ...(forVisit ? { visit } : {}),
    };
  };

  const send = async (e, forVisit) => {
    e.preventDefault();
    if (submitting) return;
    const payload = readPayload(forVisit);
    if (!payload) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/request-pricing`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Something went wrong.");

      // The enquiry is saved: count it for Google Ads, once per couple.
      if (!result.repeat) trackEnquiryConversion(vendorId);
      rememberEnquiry(vendorId);
      // Signed-in couples also get a chat thread with the vendor.
      if (token) {
        try {
          const requestId = result?.request?.id || null;
          await messagesApi.createConversation({ vendorId, ...(requestId ? { requestId } : {}) });
        } catch (convErr) {
          // Non-fatal: the conversation may already exist.
          console.warn("createConversation warning:", convErr?.message || convErr);
        }
      }
      setSent({ phone: payload.phone, visit: forVisit ? visit : null, quote: !forVisit && picked?.ok ? picked : null });
      setStep("done");
    } catch (err) {
      setError(err.message);
      console.error("Failed to send enquiry:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const contactFields = (
    <>
      <Row className="gx-3 gy-0">
        <Col md={6}>
          <Form.Group className="mb-3" controlId="enquiry-name">
            <Form.Label>Name *</Form.Label>
            <Form.Control type="text" name="name" autoComplete="name" placeholder="Your full name" value={formData.name} onChange={handleChange} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-3" controlId="enquiry-phone">
            <Form.Label>WhatsApp Number *</Form.Label>
            <Form.Control type="tel" name="phone" autoComplete="tel" placeholder="10-digit mobile number" value={formData.phone} onChange={handleChange} />
          </Form.Group>
        </Col>
      </Row>
    </>
  );

  const phoneNote = (
    <p className="text-muted text-center mt-2 mb-0" style={{ fontSize: "12px" }}>
      We share your number only with {vendorName}, to reply to this enquiry.
    </p>
  );

  const titles = {
    plan: ["Get your price", options.length ? "Step 1 of 2: your event" : "Step 1 of 2: your date"],
    contact: ["Where should they send it?", "Step 2 of 2: your name and number"],
    visit: ["Book a free venue visit", `Choose a day and time. ${vendorName} will confirm it.`],
    done: [sent?.visit ? "Visit request sent" : "Enquiry sent", ""],
  };
  const [title, subtitle] = titles[step];

  const callHref = telHref(vendorPhone(vendorDetails));
  const chatHref = whatsappHref(
    vendorWhatsapp(vendorDetails),
    `Hi, I just sent an enquiry${sent?.quote ? ` for ${sent.quote.summary}` : ""} on HappyWedz and would like to discuss my requirements.`,
  );

  return (
    <div className="pricing-model">
      {/* Once sent, a stray tap outside must not hide the confirmation. */}
      <Modal show={show} onHide={handleClose} centered backdrop={step === "done" ? "static" : true} aria-labelledby="enquiry-title">
        <Modal.Header closeButton>
          <div>
            <h5 className="mb-1" id="enquiry-title">{title}</h5>
            {subtitle && <p className="mb-0 text-muted" style={{ fontSize: "12px" }}>{subtitle}</p>}
          </div>
        </Modal.Header>

        <Modal.Body>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}

          {step === "plan" && (
            <Form onSubmit={toContact} className="custom-form" noValidate>
              {options.length > 0 && (
                <Form.Group className="mb-3" controlId="enquiry-package">
                  <Form.Label>Package</Form.Label>
                  <Form.Select value={choice ? optionKey(choice) : ""} onChange={(e) => pickOption(e.target.value)}>
                    <option value="">Not sure yet</option>
                    {options.map((o) => (
                      <option key={optionKey(o)} value={optionKey(o)}>{o.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              )}
              {(venue || options.length > 0) && (
                <Form.Group className="mb-3" controlId="enquiry-guests">
                  <Form.Label>Number of guests{choice ? "" : " (optional)"}</Form.Label>
                  <Form.Control type="number" inputMode="numeric" min="1" placeholder="For example 300" value={guests} onChange={(e) => setGuests(e.target.value)} />
                </Form.Group>
              )}
              <EventDatePicker formData={formData} setFormData={setFormData} availableSlots={availableSlots} />
              {picked?.ok && (
                <div className="border rounded-3 p-3 mb-3" style={{ background: "#fff8fb" }}>
                  <PriceBreakdown quote={picked} compact />
                  <small className="text-muted">{picked.summary}{picked.gstPercent === null ? ", before GST" : ""}</small>
                </div>
              )}
              <Button type="submit" variant="primary" className="w-100">Next</Button>
            </Form>
          )}

          {step === "contact" && (
            <Form onSubmit={(e) => send(e, false)} className="custom-form" noValidate>
              {contactFields}
              <Form.Group className="mb-3" controlId="enquiry-email">
                <Form.Label>Email (optional, for a confirmation)</Form.Label>
                <Form.Control type="email" name="email" autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} />
              </Form.Group>
              <div className="d-flex gap-2">
                <Button type="button" variant="outline-secondary" style={{ flex: "0 0 auto" }} onClick={() => { setError(null); setStep("plan"); }}>
                  Back
                </Button>
                <Button type="submit" variant="primary" className="flex-grow-1" disabled={submitting}>
                  {submitting ? "Sending..." : <><FaPaperPlane className="me-2" />Send enquiry</>}
                </Button>
              </div>
              {phoneNote}
            </Form>
          )}

          {step === "visit" && (
            <Form onSubmit={(e) => send(e, true)} className="custom-form" noValidate>
              <Row className="gx-3 gy-0">
                <Col xs={6}>
                  <Form.Group className="mb-3" controlId="visit-date">
                    <Form.Label>Day *</Form.Label>
                    <Form.Control type="date" min={range.min} max={range.max} value={visit.date} onChange={(e) => setVisit((v) => ({ ...v, date: e.target.value }))} />
                  </Form.Group>
                </Col>
                <Col xs={6}>
                  <Form.Group className="mb-3" controlId="visit-time">
                    <Form.Label>Time *</Form.Label>
                    <Form.Select value={visit.time} onChange={(e) => setVisit((v) => ({ ...v, time: e.target.value }))}>
                      <option value="">Choose</option>
                      {VISIT_TIMES.map((time) => (
                        <option key={time} value={time}>{visitTimeLabel(time)}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              {contactFields}
              <Button type="submit" variant="primary" className="w-100" disabled={submitting}>
                {submitting ? "Sending..." : <><FaCalendarCheck className="me-2" />Ask for this visit</>}
              </Button>
              {phoneNote}
            </Form>
          )}

          {step === "done" && (
            <div className="text-center" role="status">
              <FaCheckCircle size={44} color="#1b7a43" className="mb-3" />
              {sent.visit ? (
                <p className="mb-3">
                  You asked to visit on <strong>{visitText(sent.visit)}</strong>. {vendorName} will confirm the time at <strong>{sent.phone}</strong>.
                </p>
              ) : (
                <p className="mb-3">{vendorName} will contact you at <strong>{sent.phone}</strong>.</p>
              )}
              {sent.quote && (
                <div className="border rounded-3 p-3 mb-3 text-start" style={{ background: "#fff8fb" }}>
                  <div className="fw-semibold fs-14 mb-2">{sent.quote.summary}</div>
                  <PriceBreakdown quote={sent.quote} />
                  <p className="text-muted mb-0 mt-2" style={{ fontSize: "12px" }}>An estimate. {vendorName} confirms the final price.</p>
                </div>
              )}
              <div className="d-flex gap-2 mb-2">
                {callHref && (
                  <a className="btn text-white flex-fill text-nowrap" style={{ background: PINK }} href={callHref} onClick={() => trackContactTap("call", vendorId)}>
                    <FaPhoneAlt size={13} className="me-2" />Call
                  </a>
                )}
                {chatHref && (
                  <a className="btn text-white flex-fill text-nowrap" style={{ background: "#12833e" }} href={chatHref} target="_blank" rel="noopener noreferrer" onClick={() => trackContactTap("whatsapp", vendorId)}>
                    <FaWhatsapp size={16} className="me-2" />WhatsApp
                  </a>
                )}
              </div>
              {venue && !sent.visit && (
                <button type="button" className="btn btn-outline-primary w-100 mb-2" onClick={() => setStep("visit")}>
                  <FaCalendarCheck size={14} className="me-2" />Book a free venue visit
                </button>
              )}
              <Button type="button" variant="link" onClick={handleClose}>Done</Button>
            </div>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default PricingModal;
