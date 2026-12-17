import React, { useState, useEffect, useMemo } from "react";
import {
  FiKey,
  FiMail,
  FiCopy,
  FiEye,
  FiEyeOff,
  FiShare2,
  FiPlus,
  FiTrash2,
  FiCheckCircle,
  FiAlertCircle,
  FiX,
  FiCalendar,
  FiUsers,
  FiActivity,
  FiRefreshCw,
  FiInfo,
} from "react-icons/fi";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./tokens-sharing.css";
import { CiVideoOff } from "react-icons/ci";
import ShareModal from "./ShareModal";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import StatusChip from "../shared/StatusChip";
import LimitButton from "./LimitButton";
import MomentsSkeleton from "./MomentsSkeleton";
import { CodeListPager, CodeListToolbar, useCodeList } from "./CodeListControls";
import SectionHead from "./SectionHead";
import {
  codeStatus,
  codeTotals,
  eventName,
  formatDay,
  formatWhen,
  CODE_STATUS_LABEL,
  CODE_STATUS_TONE,
} from "./momentsFormat";

const TokensSharing = ({ onNavigate }) => {
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedToken, setSelectedToken] = useState(null);
  const [generateLoading, setGenerateLoading] = useState(false);
  const [tokenType, setTokenType] = useState("private");
  const [copySuccess, setCopySuccess] = useState("");
  const [vendorId, setVendorId] = useState(null);
  const storedVendorId = useSelector((state) => state.vendorAuth.vendor.id);
  // The vendor's events (for names and the "which event" choice) and plan
  // limits (a vendor over their access-code allowance cannot generate more).
  const [events, setEvents] = useState([]);
  const [quota, setQuota] = useState(null);
  const [eventId, setEventId] = useState("");
  const [expiresOn, setExpiresOn] = useState("");

  const fetchEventsAndQuota = async () => {
    const [eventsRes, quotaRes] = await Promise.all([
      axiosInstance.get("/events").catch(() => null),
      axiosInstance.get("/vendor/me/moments-quota").catch(() => null),
    ]);
    if (eventsRes?.data?.success) setEvents(eventsRes.data.events || []);
    if (quotaRes?.data?.success) setQuota(quotaRes.data);
  };

  useEffect(() => {
    setVendorId(storedVendorId);
    fetchTokens(storedVendorId);
    fetchEventsAndQuota();
  }, []);

  const eventsById = useMemo(() => new Map(events.map((e) => [Number(e.id), e])), [events]);
  // Long lists: search, status filter and ten per page (issue 25).
  const list = useCodeList(tokens, eventsById);
  const totals = codeTotals(tokens);
  const viewPlans = onNavigate ? () => onNavigate("packages-storage") : undefined;
  const openGenerate = () => {
    setEventId(events[0]?.id ? String(events[0].id) : "");
    setExpiresOn("");
    setShowGenerateModal(true);
  };
  // Tomorrow, as the earliest expiry the date picker offers.
  const minExpiry = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const fetchTokens = async (vId) => {
    try {
      setLoading(true);
      const response = await axiosInstance.get(`/token/vendor/${vId}`);

      if (response.data.success) {
        setTokens(response.data.tokens);
      } else {
        setError("We couldn't load your access codes.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "We couldn't load your access codes.");
      console.error("Tokens error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateToken = async () => {
    try {
      setGenerateLoading(true);
      const response = await axiosInstance.post("/token/generate", {
        type: tokenType,
        event_id: eventId ? Number(eventId) : undefined,
        // End of the chosen day, so a code "valid until 30 Jan" works all of 30 Jan.
        expires_at: expiresOn ? new Date(`${expiresOn}T23:59:59`).toISOString() : undefined,
      });
      if (response.data.success) {
        setShowGenerateModal(false);
        setTokenType("private");
        fetchTokens(vendorId);
        fetchEventsAndQuota();
        showNotification("Access code created", "success");
      }
    } catch (err) {
      showNotification(
        err.response?.data?.message || "Could not create the access code",
        "error",
      );
    } finally {
      setGenerateLoading(false);
    }
  };

  const handleDisableToken = async (tokenId) => {
    if (
      !window.confirm(
        "Disable this access code? Anyone using it will no longer be able to open the gallery. This cannot be undone."
      )
    )
      return;

    try {
      const response = await axiosInstance.put(`/token/${tokenId}/disable`);

      if (response.data.success) {
        fetchTokens(vendorId);
        showNotification("Access code disabled", "success");
      }
    } catch (err) {
      showNotification(
        err.response?.data?.message || "Couldn't disable this access code",
        "error",
      );
    }
  };

  const handleShareViaEmail = async (email) => {
    if (!email || !selectedToken) {
      return Promise.reject(new Error("Enter an email address"));
    }

    try {
      const response = await axiosInstance.post("/token/share-email", {
        token: selectedToken.token,
        emails: [email],
      });

      if (response.data.success) {
        return Promise.resolve();
      } else {
        return Promise.reject(new Error("Failed to send invitation"));
      }
    } catch (err) {
      return Promise.reject(err);
    }
  };

  const handleBulkShareComplete = () => {
    setShowShareModal(false);
    setSelectedToken(null);
    fetchTokens(vendorId);
    showNotification("Gallery invitations sent successfully!", "success");
  };

  const handleCopyToken = (token) => {
    const galleryUrl = `${window.location.origin}/gallery/${token}`;
    navigator.clipboard.writeText(galleryUrl);
    setCopySuccess(token);
    setTimeout(() => setCopySuccess(""), 2000);
    showNotification("Gallery link copied to clipboard!", "success");
  };

  const showNotification = (message, type) => {
    if (type === "error") toast.error(message);
    else toast.success(message);
  };

  const openShareModal = (token) => {
    setSelectedToken(token);
    setShowShareModal(true);
  };

  const formatDate = (dateString) => (dateString ? formatDay(dateString) : "No expiry");

  if (loading) {
    return (
      <MomentsSkeleton variant="table" label="Loading access codes" />
    );
  }

  if (error) {
    return (
      <div className="tokens-container">
        <div className="error-state">
          <FiAlertCircle size={48} />
          <h4 className="mt-3">We couldn't load your access codes</h4>
          <p>{error}</p>
          <button
            type="button"
            className="vd-btn vd-btn-primary mt-3"
            onClick={() => fetchTokens(vendorId)}
          >
            <FiRefreshCw className="me-2" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="tokens-container">
      {/* Header */}
      <SectionHead
        title="Access codes"
        sub="A code opens one event's gallery. Share it with the couple or their guests."
        actions={
          <LimitButton quota={quota} limitKey="accessCodes" onClick={openGenerate} onViewPlans={viewPlans}>
            <FiPlus size={18} aria-hidden="true" />
            Generate access code
          </LimitButton>
        }
      />

      {/* Stats Cards */}
      <div className="stats-row">
        <div className="stat-box">
          <div className="stat-icon-wrapper">
            <FiKey size={20} />
          </div>
          <div>
            <p className="stat-box-label">Access codes</p>
            <h3 className="stat-box-value">{totals.total}</h3>
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-icon-wrapper">
            <FiCheckCircle size={20} />
          </div>
          <div>
            <p className="stat-box-label">Active codes</p>
            <h3 className="stat-box-value">
              {totals.active}
            </h3>
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-icon-wrapper">
            <FiEye size={20} />
          </div>
          <div>
            <p className="stat-box-label">Total Views</p>
            <h3 className="stat-box-value">
              {totals.views}
            </h3>
          </div>
        </div>
        <div className="stat-box">
          <div className="stat-icon-wrapper">
            <FiMail size={20} />
          </div>
          <div>
            <p className="stat-box-label">Emails Sent</p>
            <h3 className="stat-box-value">
              {totals.emails}
            </h3>
          </div>
        </div>
      </div>

      {/* Tokens Table */}
      {tokens.length === 0 ? (
        <div className="empty-state-card">
          <FiKey size={64} />
          <h3>No access codes yet</h3>
          <p>
            Generate your first access code to share an event's gallery with
            the couple and their guests.
          </p>
          <div className="mt-3">
            <LimitButton quota={quota} limitKey="accessCodes" onClick={openGenerate} onViewPlans={viewPlans}>
              <FiPlus size={18} aria-hidden="true" />
              Generate access code
            </LimitButton>
          </div>
        </div>
      ) : (
        <div className="table-card">
          <CodeListToolbar list={list} />
          {list.view.total === 0 && (
            <div className="mp-list-empty">No access codes match. Try another search or status.</div>
          )}
          <div className="table-responsive">
            <table className="tokens-table">
              <thead>
                <tr>
                  <th>Access code</th>
                  <th>Type</th>
                  <th>Event</th>
                  <th>Status</th>
                  <th>Views</th>
                  <th>Emails Sent</th>
                  <th>Expires</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.view.items.map((token) => {
                  const status = codeStatus(token);
                  return (
                  <tr key={token.id} className="token-row">
                    <td>
                      <div className="token-code-cell">
                        <FiKey className="me-2" />
                        <code className="token-code inter">{token.token}</code>
                      </div>
                    </td>
                    <td>
                      <span className={`inter badge badge-${token.type}`}>
                        {token.type}
                      </span>
                    </td>
                    <td>
                      <div className="event-cell inter">
                        <FiCalendar size={14} className="me-1" aria-hidden="true" />
                        {eventName(token, eventsById)}
                      </div>
                    </td>
                    <td>
                      <StatusChip label={CODE_STATUS_LABEL[status]} tone={CODE_STATUS_TONE[status]} />
                    </td>
                    <td>
                      <div className="views-cell inter">
                        <FiEye size={14} className="me-1" />
                        <span className="inter">{token.view_count || 0}</span>
                        <small className="text-muted ms-1 inter">
                          ({token.unique_views || 0} unique)
                        </small>
                      </div>
                    </td>
                    <td>
                      <div className="emails-cell inter">
                        <FiMail size={14} className="me-1" />
                        <span className="inter">
                          {token.email_sent_count || 0}
                        </span>
                        {token.last_shared_at && (
                          <small className="text-muted d-block inter">
                            Last sent {formatWhen(token.last_shared_at)}
                          </small>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="expiry-cell inter">
                        <span className="inter">
                          {formatDate(token.expires_at)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="created-cell inter">
                        <span className="inter">
                          {formatDay(token.created_at)}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="action-btn"
                          onClick={() => handleCopyToken(token.token)}
                          title="Copy Link"
                        >
                          {copySuccess === token.token ? (
                            <FiCheckCircle size={26} className="text-success" />
                          ) : (
                            <FiCopy size={26} />
                          )}
                        </button>
                        <button
                          className="action-btn"
                          onClick={() => openShareModal(token)}
                          title="Share via Email"
                          disabled={status !== "active"}
                        >
                          <FiShare2 size={26} />
                        </button>
                        <button
                          className="action-btn danger"
                          onClick={() => handleDisableToken(token.id)}
                          title="Disable access code"
                          disabled={token.status === "disabled"}
                        >
                          <CiVideoOff size={26} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile View */}
          <div className="mobile-tokens">
            {list.view.items.map((token) => {
              const status = codeStatus(token);
              return (
              <div key={token.id} className="mobile-token-card">
                <div className="mobile-token-header">
                  <div className="token-code-cell">
                    <FiKey className="me-2" />
                    <code className="token-code inter">{token.token}</code>
                  </div>
                  <StatusChip label={CODE_STATUS_LABEL[status]} tone={CODE_STATUS_TONE[status]} />
                </div>

                <div className="mobile-token-body">
                  <div className="mobile-info-row">
                    <span className="mobile-label inter">Type:</span>
                    <span className={`inter badge badge-${token.type}`}>
                      {token.type}
                    </span>
                  </div>
                  <div className="mobile-info-row">
                    <span className="mobile-label inter">Event:</span>
                    <span className="inter">{eventName(token, eventsById)}</span>
                  </div>
                  <div className="mobile-info-row">
                    <span className="mobile-label inter">Views:</span>
                    <span className="inter">
                      {token.view_count || 0} ({token.unique_views || 0} unique)
                    </span>
                  </div>
                  <div className="mobile-info-row">
                    <span className="mobile-label inter">Emails Sent:</span>
                    <span className="inter">{token.email_sent_count || 0}</span>
                  </div>
                  <div className="mobile-info-row">
                    <span className="mobile-label inter">Expires:</span>
                    <span className="inter">
                      {formatDate(token.expires_at)}
                    </span>
                  </div>
                </div>

                <div className="mobile-token-actions">
                  <button
                    className="action-btn-mobile inter"
                    onClick={() => handleCopyToken(token.token)}
                  >
                    <FiCopy size={16} />
                    Copy
                  </button>
                  <button
                    className="action-btn-mobile inter danger"
                    onClick={() => openShareModal(token)}
                    disabled={status !== "active"}
                  >
                    <FiShare2 size={16} />
                    Share
                  </button>
                  <button
                    className="action-btn-mobile inter danger"
                    onClick={() => handleDisableToken(token.id)}
                    disabled={token.status === "disabled"}
                  >
                    <FiEyeOff size={16} />
                    Disable
                  </button>
                </div>
              </div>
              );
            })}
          </div>
          <CodeListPager list={list} />
        </div>
      )}

      {/* Share Modal */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => {
          setShowShareModal(false);
          setSelectedToken(null);
        }}
        projectData={{
          shareLink: selectedToken
            ? `${window.location.origin}/gallery/${selectedToken.token}`
            : "",
          generalAccess: {
            title: "Anyone with the link",
            description: "Anyone on the internet with the link can view",
            role: "Can view",
          },
          people: [],
          onInvite: handleShareViaEmail,
          onBulkComplete: handleBulkShareComplete,
        }}
      />

      {/* Generate Token Modal */}
      {showGenerateModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowGenerateModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4 className="modal-title fs-20 inter">
                <FiKey className="me-2" />
                Generate access code
              </h4>
              <button
                className="modal-close"
                onClick={() => setShowGenerateModal(false)}
              >
                <FiX size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label inter">Who can open it?</label>
                <div className="token-type-grid">
                  <div
                    className={`token-type-card inter ${
                      tokenType === "private" ? "selected" : ""
                    }`}
                    onClick={() => setTokenType("private")}
                  >
                    <div className="token-type-icon private inter">
                      <FiEyeOff size={28} />
                    </div>
                    <h4 className="token-type-title fs-16 inter">
                      Private Gallery
                    </h4>
                    <p className="token-type-description fs-14">
                      Only accessible with token link. Perfect for
                      client-exclusive galleries.
                    </p>
                    <div className="token-type-features fs-14">
                      <div className="feature-item inter">
                        <FiCheckCircle size={14} />
                        <span className="inter">Secure access</span>
                      </div>
                      <div className="feature-item inter">
                        <FiCheckCircle size={14} />
                        <span className="inter">Email sharing</span>
                      </div>
                      <div className="feature-item inter">
                        <FiCheckCircle size={14} />
                        <span className="inter">View tracking</span>
                      </div>
                    </div>
                    {tokenType === "private" && (
                      <div className="selected-badge inter">
                        <FiCheckCircle size={16} />
                        Selected
                      </div>
                    )}
                  </div>

                  <div
                    className={`token-type-card ${
                      tokenType === "public" ? "selected" : ""
                    }`}
                    onClick={() => setTokenType("public")}
                  >
                    <div className="token-type-icon public">
                      <FiEye size={28} />
                    </div>
                    <h4 className="token-type-title fs-16 inter">
                      Public Gallery
                    </h4>
                    <p className="token-type-description fs-14 inter">
                      Open to everyone with the link. Ideal for portfolio
                      showcases.
                    </p>
                    <div className="token-type-features fs-14 inter">
                      <div className="feature-item inter">
                        <FiCheckCircle size={14} />
                        <span className="inter">No restrictions</span>
                      </div>
                      <div className="feature-item">
                        <FiCheckCircle size={14} />
                        <span className="inter">Easy sharing</span>
                      </div>
                      <div className="feature-item inter">
                        <FiCheckCircle size={14} />
                        <span className="inter">SEO friendly</span>
                      </div>
                    </div>
                    {tokenType === "public" && (
                      <div className="selected-badge inter">
                        <FiCheckCircle size={16} />
                        <span className="inter">Selected</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="form-group mt-3">
                <label className="form-label inter" htmlFor="code-event">
                  Event
                </label>
                {events.length ? (
                  <select
                    id="code-event"
                    className="form-select"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                        {ev.event_date ? ` · ${formatDay(ev.event_date)}` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="token-info-box inter">
                    <FiInfo size={18} className="token-info-box-icon" aria-hidden="true" />
                    <span className="inter">Create an event first: a code opens one event's gallery.</span>
                  </div>
                )}
              </div>

              <div className="form-group mt-3">
                <label className="form-label inter" htmlFor="code-expiry">
                  Expires on <span className="text-muted fw-normal">(optional)</span>
                </label>
                <input
                  id="code-expiry"
                  type="date"
                  className="form-control"
                  min={minExpiry}
                  value={expiresOn}
                  onChange={(e) => setExpiresOn(e.target.value)}
                  aria-describedby="code-expiry-help"
                />
                <small id="code-expiry-help" className="text-muted">
                  Leave empty for a code that does not expire.
                </small>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="vd-btn vd-btn-outline"
                onClick={() => setShowGenerateModal(false)}
                disabled={generateLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="vd-btn vd-btn-primary"
                onClick={handleGenerateToken}
                disabled={generateLoading || !eventId}
              >
                {generateLoading ? (
                  <>
                    <div className="spinner-small"></div>
                    Generating...
                  </>
                ) : (
                  <>
                    <FiPlus className="me-2" />
                    Generate code
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TokensSharing;
