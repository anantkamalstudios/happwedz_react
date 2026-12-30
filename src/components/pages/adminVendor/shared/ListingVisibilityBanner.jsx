import React from "react";
import { Link } from "react-router-dom";
import { FiEyeOff } from "react-icons/fi";
import { useStorefrontStatus } from "../../../../context/StorefrontStatusContext";
import { useVendorAccess } from "../../../../context/VendorAccessContext";
import { listingVisibility } from "../storefront/listingVisibility";

/**
 * "Your listing is not visible to couples" (issue 19), at the top of Home and
 * Storefront. Renders nothing while loading or when couples can see the
 * listing, so it never claims a listing is hidden when it is not.
 */
export default function ListingVisibilityBanner() {
  const storefront = useStorefrontStatus();
  const access = useVendorAccess();
  if (storefront.loading || access.loading || storefront.failed || access.failed) return null;

  const state = listingVisibility({
    listing: access.listing,
    service: storefront.service,
    verificationStatus: access.verificationStatus,
  });
  if (!state.known || state.visible) return null;

  return (
    <div className="vd-visibility-banner" role="status">
      <span className="vd-visibility-banner-icon" aria-hidden="true">
        <FiEyeOff />
      </span>
      <div className="vd-visibility-banner-text">
        <strong>Your listing is not visible to couples</strong>
        <span>{state.reason}</span>
      </div>
      {state.action && (
        <Link to={state.action.to} className="vd-visibility-banner-btn">
          {state.action.label}
        </Link>
      )}
    </div>
  );
}
