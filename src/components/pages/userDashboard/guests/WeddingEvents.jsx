import React, { useState } from "react";
import { FaPlus, FaEdit, FaTrash, FaUsers, FaCheck, FaTimes } from "react-icons/fa";
import Swal from "sweetalert2";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./WeddingEvents.css";

const BLANK = { name: "", eventDate: "", startTime: "", venue: "" };

/**
 * The couple's ceremonies, with a headcount for each.
 *
 * Counts are of people rather than rows, the same way the guest list
 * headline counts them: a guest marked "+2" is three at the table. The two
 * have to agree or neither is worth reading.
 *
 * Guests nobody has sorted into a ceremony are shown on their own rather
 * than folded into a total. A catering figure that quietly included or left
 * them out would be wrong in a way nobody could see.
 */
const WeddingEvents = ({ events, unassigned, totals, onChanged, loading }) => {
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setForm(BLANK);
    setEditingId(null);
    setOpen(false);
    setError("");
  };

  const save = async () => {
    if (!form.name.trim()) {
      setError("Give the ceremony a name, like Mehendi or Reception.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editingId) await axiosInstance.put(`/guestlist/events/${editingId}`, form);
      else await axiosInstance.post("/guestlist/events", form);
      reset();
      onChanged();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save that ceremony.");
    } finally {
      setBusy(false);
    }
  };

  const edit = (event) => {
    setForm({
      name: event.name || "",
      eventDate: event.eventDate || "",
      startTime: event.startTime || "",
      venue: event.venue || "",
    });
    setEditingId(event.id);
    setOpen(true);
    setError("");
  };

  const remove = async (event) => {
    const confirmed = await Swal.fire({
      title: `Remove ${event.name}?`,
      // Said plainly, because "delete" next to a guest count reads as though
      // the guests go too.
      text: "The ceremony and its invitations go. Your guests stay on the list.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ed1173",
      confirmButtonText: "Remove it",
    });
    if (!confirmed.isConfirmed) return;

    try {
      const { data } = await axiosInstance.delete(`/guestlist/events/${event.id}`);
      onChanged();
      Swal.fire({ icon: "success", text: data.message, timer: 2000, showConfirmButton: false });
    } catch (err) {
      Swal.fire({
        icon: "error",
        text: err.response?.data?.message || "Could not remove that ceremony.",
      });
    }
  };

  const inviteEveryone = async (event) => {
    const confirmed = await Swal.fire({
      title: `Invite everyone to ${event.name}?`,
      text: `All ${totals.guests} guests on your list will be marked as invited. You can take people off afterwards.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ed1173",
      confirmButtonText: "Invite everyone",
    });
    if (!confirmed.isConfirmed) return;

    try {
      const { data } = await axiosInstance.post(`/guestlist/events/${event.id}/guests`, {
        allGuests: true,
      });
      onChanged();
      Swal.fire({ icon: "success", text: data.message, timer: 2200, showConfirmButton: false });
    } catch (err) {
      Swal.fire({
        icon: "error",
        text: err.response?.data?.message || "Could not invite your guests.",
      });
    }
  };

  const whenLine = (event) => {
    const date = event.eventDate
      ? new Date(`${event.eventDate}T00:00:00`).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "";
    return [date, event.startTime, event.venue].filter(Boolean).join(" · ");
  };

  return (
    <div className="wev-wrap">
      <div className="wev-head">
        <div>
          <h5 className="wev-title">Ceremonies</h5>
          <p className="wev-sub">
            Most guests are not invited to everything. Say who comes to what, and
            each ceremony gets its own headcount for catering and seating.
          </p>
        </div>
        {!open && (
          <button type="button" className="wev-btn wev-btn--primary" onClick={() => setOpen(true)}>
            <FaPlus /> Add a ceremony
          </button>
        )}
      </div>

      {open && (
        <div className="wev-form">
          <div className="wev-form-grid">
            <div>
              <label className="wev-label" htmlFor="wev-name">Name</label>
              <input
                id="wev-name"
                className="wev-input"
                placeholder="Mehendi, Sangeet, Reception…"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <label className="wev-label" htmlFor="wev-date">Date</label>
              <input
                id="wev-date"
                type="date"
                className="wev-input"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              />
            </div>
            <div>
              <label className="wev-label" htmlFor="wev-time">Time</label>
              <input
                id="wev-time"
                className="wev-input"
                // Free text on purpose: couples write "evening" and "7pm
                // onwards" far more often than a clock time.
                placeholder="7pm onwards, evening…"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </div>
            <div>
              <label className="wev-label" htmlFor="wev-venue">Venue</label>
              <input
                id="wev-venue"
                className="wev-input"
                placeholder="Nahata Lawns"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
              />
            </div>
          </div>

          {error && <p className="wev-error">{error}</p>}

          <div className="wev-form-actions">
            <button type="button" className="wev-btn" onClick={reset} disabled={busy}>
              <FaTimes /> Cancel
            </button>
            <button type="button" className="wev-btn wev-btn--primary" onClick={save} disabled={busy}>
              <FaCheck /> {busy ? "Saving…" : editingId ? "Save changes" : "Add ceremony"}
            </button>
          </div>
        </div>
      )}

      {loading && <p className="wev-empty">Loading your ceremonies…</p>}

      {!loading && events.length === 0 && !open && (
        <p className="wev-empty">
          No ceremonies yet. Add your mehendi, sangeet, wedding and reception, then
          say who is invited to each.
        </p>
      )}

      {!loading && events.length > 0 && (
        <div className="wev-grid">
          {events.map((event) => (
            <div key={event.id} className="wev-card">
              <div className="wev-card-head">
                <h6 className="wev-card-name">{event.name}</h6>
                <div className="wev-card-tools">
                  <button type="button" title="Edit" onClick={() => edit(event)}>
                    <FaEdit />
                  </button>
                  <button type="button" title="Remove" onClick={() => remove(event)}>
                    <FaTrash />
                  </button>
                </div>
              </div>

              {whenLine(event) && <p className="wev-card-when">{whenLine(event)}</p>}

              <div className="wev-card-counts">
                <div>
                  <strong>{event.invitedPeople}</strong>
                  <span>
                    people invited
                    {event.invitedPeople !== event.invited &&
                      ` (${event.invited} ${event.invited === 1 ? "name" : "names"})`}
                  </span>
                </div>
                <div>
                  <strong>{event.attendingPeople}</strong>
                  <span>coming</span>
                </div>
              </div>

              {event.invited === 0 && (
                <button
                  type="button"
                  className="wev-btn wev-btn--ghost wev-card-action"
                  onClick={() => inviteEveryone(event)}
                  disabled={!totals.guests}
                >
                  <FaUsers /> Invite everyone
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && events.length > 0 && unassigned.guests > 0 && (
        <p className="wev-unassigned">
          <strong>{unassigned.guests}</strong> guest{unassigned.guests === 1 ? " is" : "s are"} not
          in any ceremony yet ({unassigned.people} {unassigned.people === 1 ? "person" : "people"}).
          They are in no headcount above — use the Ceremony filter on the left to find them.
        </p>
      )}
    </div>
  );
};

export default WeddingEvents;
