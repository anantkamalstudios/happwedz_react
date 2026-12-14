// Can couples see this vendor's listing, and if not, why and what to do.
//
// The site hides listings only when the server enforces it
// (ENFORCE_STOREFRONT_STATUS, reported by /vendor/me/access as
// listing.statusEnforced). Until then every listing is public whatever its
// publish/hide status, so the dashboard must not claim otherwise.
import { photoCount, storefrontLink } from "./storefrontChecklist";

/**
 * @returns {{ visible: boolean, known: boolean, reason?: string, action?: { label: string, to: string } }}
 * known=false while the facts are still loading: show nothing.
 */
export function listingVisibility({ listing, service, verificationStatus }) {
  if (!listing) return { visible: true, known: false };
  if (!listing.statusEnforced) return { visible: true, known: true };

  const business = storefrontLink({ tab: "business" });
  if (!service) {
    return {
      visible: false,
      known: true,
      reason: "You haven't set up your storefront yet.",
      action: { label: "Set up storefront", to: storefrontLink({ tab: "vendor-basic" }) },
    };
  }
  if (verificationStatus !== "approved") {
    return verificationStatus === "pending"
      ? { visible: false, known: true, reason: "HappyWedz is verifying your business. Your listing goes live once it's approved.", action: { label: "View business details", to: business } }
      : {
          visible: false,
          known: true,
          reason:
            verificationStatus === "rejected"
              ? "Your business verification was not approved. Please update your documents and submit again."
              : "Verify your business so couples can find you.",
          action: { label: "Verify business", to: business },
        };
  }
  if (service.status !== "publish") {
    return photoCount(service) === 0
      ? { visible: false, known: true, reason: "Add photos of your work and your listing goes live.", action: { label: "Add photos", to: storefrontLink({ tab: "photos" }) } }
      : { visible: false, known: true, reason: "Your listing is set to hidden.", action: { label: "Change visibility", to: `${storefrontLink({ tab: "vendor-basic" })}&field=visibility` } };
  }
  if (!listing.accountApproved) {
    return { visible: false, known: true, reason: "Your account is waiting for approval by the HappyWedz team." };
  }
  return { visible: true, known: true };
}
