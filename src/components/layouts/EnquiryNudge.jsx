import React, { useEffect, useState } from "react";
import { FaTimes } from "react-icons/fa";
import { closeNudge, nudgeAllowed } from "../../utils/enquiryNudge";

const WAIT_MS = 10000;
const RETRY_MS = 3000;

/** Something else has the couple's attention: a form, a dialog, the chat or the cookie box. */
const busy = () =>
  /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") ||
  Boolean(document.querySelector(".modal.show, .swal2-container, .cookie-consent, .hw-gennie-panel"));

/**
 * A small bar at the bottom, 10 seconds after a vendor's page opens. Closing it
 * keeps it away for 7 days; it never returns to a couple who enquired here.
 */
const EnquiryNudge = ({ vendorId, blocked, onGetPrice }) => {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!vendorId) return undefined;
    setShown(false);
    let timer = setTimeout(function open() {
      if (!nudgeAllowed(vendorId)) return;
      if (busy()) timer = setTimeout(open, RETRY_MS);
      else setShown(true);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [vendorId]);

  if (!shown || blocked) return null;

  const close = () => {
    closeNudge();
    setShown(false);
  };

  return (
    <div className="enquiry-nudge" role="region" aria-label="Get your price">
      <button type="button" className="enquiry-nudge__close" onClick={close} aria-label="Close">
        <FaTimes size={14} />
      </button>
      <p className="enquiry-nudge__text">
        <strong>Is your date free?</strong> Get your exact price.
      </p>
      <div className="enquiry-nudge__actions">
        <button type="button" className="enquiry-nudge__yes" onClick={() => { setShown(false); onGetPrice(); }}>
          Get my price
        </button>
        <button type="button" className="enquiry-nudge__no" onClick={close}>Not now</button>
      </div>
    </div>
  );
};

export default EnquiryNudge;
