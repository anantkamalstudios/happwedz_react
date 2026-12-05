import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiClock, FiCheckCircle, FiX } from "react-icons/fi";
import { useSelector } from "react-redux";
import { useVendorAccess } from "../../../../context/VendorAccessContext";

const VendorTrialFunnel = () => {
  const access = useVendorAccess();
  const vendor = useSelector((state) => state.vendorAuth?.vendor);
  const subscription = access.subscription;
  const [showWelcome, setShowWelcome] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!subscription?.isTrial || !subscription.trialEndsAt || !vendor?.id) return;
    const key = `happywedz:onboarding-trial-welcome:${vendor.id}:${subscription.trialEndsAt}`;
    if (!window.localStorage.getItem(key)) setShowWelcome(true);
  }, [subscription?.isTrial, subscription?.trialEndsAt, vendor?.id]);

  useEffect(() => {
    if (!subscription?.isTrial || !subscription?.trialEndsAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [subscription?.isTrial, subscription?.trialEndsAt]);

  if (!subscription?.isTrial) return null;

  const endsAt = new Date(subscription.trialEndsAt).getTime();
  const startsAt = new Date(subscription.startsAt || endsAt - 7 * 86400000).getTime();
  const remainingMs = Math.max(0, endsAt - now);
  const totalSeconds = Math.floor(remainingMs / 1000);
  const remainingDays = Math.floor(totalSeconds / 86400);
  const remainingHours = Math.floor((totalSeconds % 86400) / 3600);
  const remainingMinutes = Math.floor((totalSeconds % 3600) / 60);
  const daysLeft = Math.max(0, Math.ceil(remainingMs / 86400000));
  const progress = Math.min(100, Math.max(0, ((now - startsAt) / Math.max(1, endsAt - startsAt)) * 100));
  const expiryLabel = new Date(endsAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const clock = `${remainingDays}d ${String(remainingHours).padStart(2, "0")}h ${String(remainingMinutes).padStart(2, "0")}m`;
  const closeWelcome = () => {
    const key = `happywedz:onboarding-trial-welcome:${vendor?.id}:${subscription.trialEndsAt}`;
    window.localStorage.setItem(key, "seen");
    setShowWelcome(false);
  };

  return (
    <>
      <div className="hw-trial-sidebar">
        <div className={`hw-trial-banner ${daysLeft <= 4 ? "hw-trial-banner--urgent" : ""}`}>
          <FiClock aria-hidden="true" />
          <div>
            <strong>7-day free trial <em>· {daysLeft} day{daysLeft === 1 ? "" : "s"} remaining</em></strong>
            <span>Live countdown: {clock} · Ends {expiryLabel}</span>
            <div className="hw-trial-banner__progress" aria-label={`${Math.round(progress)}% of trial used`}>
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
          <Link className="hw-trial-banner__cta" to="/vendor-dashboard/upgrade/vendor-plan">
            Continue with a plan
          </Link>
        </div>
      </div>

      {showWelcome && (
        <div className="hw-trial-modal-backdrop" role="presentation" onClick={closeWelcome}>
          <div
            className="hw-trial-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hw-trial-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="hw-trial-modal__close" type="button" onClick={closeWelcome} aria-label="Close">
              <FiX />
            </button>
            <div className="hw-trial-modal__icon"><FiCheckCircle /></div>
            <p className="hw-trial-modal__eyebrow">Welcome to HappyWedz</p>
            <h2 id="hw-trial-title">Your 7-day free trial has started</h2>
            <p>
              Explore your vendor tools and see how HappyWedz helps couples discover your business.
              No card is required, and nothing will be charged automatically.
            </p>
            <div className="hw-trial-modal__points">
              <span><FiCheckCircle /> Your trial is active now</span>
              <span><FiCheckCircle /> {clock} remaining</span>
              <span><FiCheckCircle /> Trial ends {expiryLabel}</span>
              <span><FiCheckCircle /> Choose a plan only when you are ready</span>
            </div>
            <div className="hw-trial-modal__actions">
              <button type="button" className="hw-trial-modal__secondary" onClick={closeWelcome}>Start exploring</button>
              <Link className="hw-trial-modal__primary" to="/vendor-dashboard/upgrade/vendor-plan" onClick={closeWelcome}>View plans</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default VendorTrialFunnel;
