import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiCheck, FiChevronRight } from "react-icons/fi";
import { useStorefrontStatus } from "../../../../context/StorefrontStatusContext";
import { useVendorAccess } from "../../../../context/VendorAccessContext";
import instagramApi from "../../../../services/api/instagramApi";
import googleProfileApi from "../../../../services/api/googleProfileApi";
import { listingChecklist } from "./dashboardStats";

/**
 * "Get your listing live" (issue 12). Shown on Home while the storefront is
 * incomplete or the vendor has no activity yet. The storefront items come
 * from the same completion config as the sidebar ring; Google and Instagram
 * appear only when the plan includes them.
 */
const ListingChecklist = ({ noActivity }) => {
  const storefront = useStorefrontStatus();
  const access = useVendorAccess();
  const hasGoogle = access.hasModule("google_profile");
  const hasInstagram = access.hasModule("instagram");
  // null = not in the plan (or unknown), true / false = connected or not.
  const [google, setGoogle] = useState(null);
  const [instagram, setInstagram] = useState(null);

  useEffect(() => {
    let alive = true;
    if (hasGoogle) {
      googleProfileApi
        .get()
        .then((view) => alive && setGoogle(view?.screen === "live"))
        .catch(() => alive && setGoogle(false));
    }
    if (hasInstagram) {
      instagramApi
        .getConnection()
        .then((data) => alive && setInstagram(Boolean(data?.connected)))
        .catch(() => alive && setInstagram(false));
    }
    return () => {
      alive = false;
    };
  }, [hasGoogle, hasInstagram]);

  if (storefront.loading || access.loading || storefront.failed || access.failed) return null;

  const items = listingChecklist({
    storefrontItems: storefront.items,
    published: storefront.service?.status === "publish",
    verificationStatus: access.verificationStatus,
    google: hasGoogle ? google : null,
    instagram: hasInstagram ? instagram : null,
  });
  const doneCount = items.filter((i) => i.done).length;
  const allDone = doneCount === items.length;

  if (allDone && !noActivity) return null;

  return (
    <section className="listing-checklist" aria-labelledby="listing-checklist-title">
      <div className="listing-checklist-head">
        <div>
          <h2 id="listing-checklist-title" className="listing-checklist-title">
            {allDone ? "Your listing is ready" : "Get your listing live"}
          </h2>
          <p className="listing-checklist-sub">
            {allDone
              ? "Everything is set up. Leads and views will show here as couples find you."
              : "Finish these steps so couples can find and contact you."}
          </p>
        </div>
        <span className="listing-checklist-count">
          {doneCount} of {items.length} done
        </span>
      </div>
      {!allDone && (
        <ul className="listing-checklist-list">
          {items.map((item) => (
            <li key={item.id}>
              <Link to={item.to} className={`listing-checklist-item${item.done ? " is-done" : ""}`}>
                <span className="listing-checklist-mark" aria-hidden="true">
                  {item.done ? <FiCheck /> : null}
                </span>
                <span className="listing-checklist-label">
                  {item.label}
                  <span className="visually-hidden">{item.done ? " (done)" : " (to do)"}</span>
                </span>
                {!item.done && <FiChevronRight className="listing-checklist-go" aria-hidden="true" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ListingChecklist;
