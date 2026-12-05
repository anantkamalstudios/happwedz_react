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

  useEffect(() => {
    if (!subscription?.isTrial || !subscription.trialEndsAt || !vendor?.id) return;
    const key = `happywedz:onboarding-trial-welcome:${vendor.id}:${subscription.trialEndsAt}`;
    if (!window.localStorage.getItem(key)) setShowWelcome(true);
  }, [subscription?.isTrial, subscription?.trialEndsAt, vendor?.id]);

  if (!subscription?.isTrial) return null;

  const daysLeft = Number(subscription.trialDaysLeft ?? 0);
  const closeWelcome = () => {
    const key = `happywedz:onboarding-trial-welcome:${vendor?.id}:${subscription.trialEndsAt}`;
    window.localStorage.setItem(key, "seen");
    setShowWelcome(false);
  };

  return (
    <>
      <div className={`hw-trial-banner ${daysLeft <= 4 ? "hw-trial-banner--urgent" : ""}`}>
        <FiClock aria-hidden="true" />
        <div>
          <strong>
            {daysLeft} day{daysLeft === 1 ? "" : "s"} left in your free trial
          </strong>
          <span>No card or payment is required during your trial.</span>
        </div>
        <Link className="hw-trial-banner__cta" to="/vendor-dashboard/upgrade/vendor-plan">
          Continue with a plan
        </Link>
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
              <span><FiCheckCircle /> {daysLeft} days remaining</span>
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
