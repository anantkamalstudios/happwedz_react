import React from "react";
import { useNavigate } from "react-router-dom";
import { FiLock, FiCheck } from "react-icons/fi";

/**
 * Shown in place of a dashboard tool the vendor's plan doesn't include.
 *
 * These tabs used to be hidden from the navbar, which made this a page almost
 * nobody saw — only someone arriving from a bookmark or an old open tab. They
 * are listed for everyone now, marked with a padlock, so this is the ordinary
 * way a vendor finds out what a feature does and what it would cost. It is
 * worth keeping it a decent page.
 *
 * `features` is what the client asked for on WhatsApp ("mention the packages
 * there itself"): a one-line description does not tell a vendor whether a
 * shared inbox and broadcasts are worth paying for, and sending them to the
 * pricing page to find out loses most of them. No prices here on purpose —
 * they live on one page, in billing, so a plan change never leaves two
 * different numbers on the site.
 *
 * Nothing here is a security boundary: the API refuses the data either way.
 */
const PlanFeatureNotice = ({ title, description, features = [] }) => {
  const navigate = useNavigate();

  return (
    <div className="container py-5">
      <div
        className="mx-auto p-4 p-md-5"
        style={{ maxWidth: 560, background: "#fff", border: "1px solid #e7e8ee", borderRadius: 14 }}
      >
        <div className="text-center">
          <div
            className="d-inline-flex align-items-center justify-content-center mb-3"
            style={{ width: 52, height: 52, borderRadius: "50%", background: "#fde7f1", color: "#ed1173" }}
          >
            <FiLock size={22} />
          </div>
          <h5 className="fw-bold mb-2">{title} is not part of your plan</h5>
          <p className="text-muted mb-0" style={{ fontSize: ".92rem" }}>
            {description} Your saved data is safe — upgrade and it comes straight back.
          </p>
        </div>

        {features.length > 0 && (
          <div
            className="mt-4 p-3 p-md-4"
            style={{ background: "#fbfbfd", border: "1px solid #eef0f5", borderRadius: 11 }}
          >
            <div
              className="fw-semibold mb-3"
              style={{ fontSize: ".78rem", letterSpacing: ".06em", color: "#8a8f9e" }}
            >
              WHAT YOU GET
            </div>
            <ul className="list-unstyled mb-0">
              {features.map((feature) => (
                <li key={feature} className="d-flex align-items-start mb-2">
                  <span
                    className="d-inline-flex align-items-center justify-content-center flex-shrink-0 me-2"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: "50%",
                      background: "#e8f6ee",
                      color: "#1a9c55",
                      marginTop: 2,
                    }}
                  >
                    <FiCheck size={11} strokeWidth={3} />
                  </span>
                  <span style={{ fontSize: ".9rem", color: "#3e4250" }}>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="text-center">
          <button
            type="button"
            className="btn mt-4"
            style={{ background: "#ed1173", color: "#fff", fontWeight: 600, padding: "10px 22px", borderRadius: 9 }}
            onClick={() => navigate("/vendor-dashboard/vendor-setting?tab=billing")}
          >
            View plans
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlanFeatureNotice;
