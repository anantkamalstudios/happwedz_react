import React, { useState, useEffect } from "react";
import { toast } from "react-toastify";
import { Modal, Form } from "react-bootstrap";
import { FiCalendar, FiMapPin, FiPlus, FiClock } from "react-icons/fi";
import { IoCloudUploadOutline } from "react-icons/io5";
import axiosInstance from "../../../../services/api/axiosInstance";
import MomentsSkeleton from "./MomentsSkeleton";
import SectionHead from "./SectionHead";

import dayjs from "dayjs";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { formatDate as fmtDate } from "../../../../utils/dateFormat";
import VdEmptyState from "../shared/VdEmptyState";
import LimitButton from "./LimitButton";
import { limitState } from "./momentsFormat";

const Events = ({ onNavigate }) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    event_date: "",
    venue: "",
  });

  // Plan limits: at or over the events allowance the Create button is
  // disabled with the reason, instead of opening a form the server refuses.
  const [quota, setQuota] = useState(null);
  const fetchQuota = () =>
    axiosInstance
      .get("/vendor/me/moments-quota")
      .then((res) => res.data?.success && setQuota(res.data))
      .catch(() => null);
  const eventLimit = limitState(quota, "events");
  const viewPlans = onNavigate ? () => onNavigate("packages-storage") : undefined;

  useEffect(() => {
    fetchEvents();
    fetchQuota();
  }, []);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get("/events");
      if (response.data.success) {
        setEvents(response.data.events);
      }
    } catch (error) {
      console.error("Error fetching events:", error);
      toast.error("Failed to load events");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.event_date || !formData.venue) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      setSubmitting(true);
      const response = await axiosInstance.post("/events", formData);
      if (response.data.success) {
        toast.success("Event created successfully");
        setShowModal(false);
        setFormData({ name: "", event_date: "", venue: "" });
        fetchEvents(); // Refresh list
        fetchQuota();
      }
    } catch (error) {
      console.error("Error creating event:", error);
      toast.error(error.response?.data?.message || "Failed to create event");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return fmtDate(dateString);
  };

  if (loading) {
    return <MomentsSkeleton variant="grid" label="Loading your events" />;
  }

  return (
    <div className="events-container">
      <SectionHead
        title="Events"
        sub="One event per wedding. Its photos, albums and access codes all belong to it."
        actions={
          <LimitButton quota={quota} limitKey="events" onClick={() => setShowModal(true)} onViewPlans={viewPlans}>
            <FiPlus size={18} aria-hidden="true" />
            Create event
          </LimitButton>
        }
      />

      <div className="row g-3">
        {events.length > 0 ? (
          events.map((event) => (
            <div key={event.id} className="col-md-6 col-xl-4">
              {/* Compact card: name, date and venue, one small action. The
                  event id meant nothing to vendors and is gone. */}
              <div className="mp-event-card">
                <h3 className="mp-card-title mp-event-name">{event.name}</h3>
                <p className="mp-event-meta">
                  <span>
                    <FiCalendar aria-hidden="true" />
                    {event.event_date ? formatDate(event.event_date) : "No date"}
                  </span>
                  <span>
                    <FiMapPin aria-hidden="true" />
                    {event.venue || "No venue"}
                  </span>
                </p>
                <div className="mp-event-actions">
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline vd-btn-sm"
                    onClick={() => onNavigate && onNavigate("upload-media", { eventId: event.id })}
                    aria-label={`Upload photos to ${event.name}`}
                  >
                    <IoCloudUploadOutline size={15} aria-hidden="true" />
                    Upload photos
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-12">
            <VdEmptyState
              icon={<FiCalendar />}
              title="No events yet"
              text="An event is one wedding: its photos, galleries and guest access codes all sit under it. Create one, then upload the photos."
              action={
                eventLimit.blocked
                  ? viewPlans && { label: "View plans", onClick: viewPlans }
                  : { label: "Create event", icon: <FiPlus aria-hidden="true" />, onClick: () => setShowModal(true) }
              }
            />
          </div>
        )}
      </div>

      {/* Create Event Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="mp-modal-title">Create event</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold inter">
                Event Name <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g. Rimesh wedz Disha"
                required
                className="inter"
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold inter">
                Event Date <span className="text-danger">*</span>
              </Form.Label>
              <LocalizationProvider dateAdapter={AdapterDayjs}>
                <DatePicker
                  value={
                    formData.event_date ? dayjs(formData.event_date) : null
                  }
                  format="DD/MM/YYYY"
                  onChange={(newValue) => {
                    const dateString = newValue
                      ? dayjs(newValue).format("YYYY-MM-DD")
                      : "";
                    handleInputChange({
                      target: { name: "event_date", value: dateString },
                    });
                  }}
                  slotProps={{
                    textField: {
                      className: "inter",
                      fullWidth: true,
                      size: "small",
                      placeholder: "Select event date",
                      InputProps: { style: { fontSize: 14 } },
                      inputProps: { style: { fontSize: 14 } },
                    },
                  }}
                />
              </LocalizationProvider>
            </Form.Group>

            <Form.Group className="mb-3 inter">
              <Form.Label className="fw-semibold inter">
                Venue <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                type="text"
                name="venue"
                value={formData.venue}
                onChange={handleInputChange}
                placeholder="e.g. Taj Palace"
                required
                className="inter"
              />
            </Form.Group>

            <div className="d-flex justify-content-end gap-2 mt-4 inter">
              <button type="button" className="vd-btn vd-btn-outline" onClick={() => setShowModal(false)}>
                Cancel
              </button>
              <button type="submit" className="vd-btn vd-btn-primary" disabled={submitting}>
                {submitting ? "Creating…" : "Create event"}
              </button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </div>
  );
};

export default Events;
