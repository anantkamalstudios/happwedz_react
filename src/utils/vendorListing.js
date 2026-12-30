import { API_BASE_URL } from "../config/constants";

/**
 * A vendor's public listing from the VENDOR's id, or null. (/vendor-services/:id
 * takes the listing's own id: asked with a vendor id it returns someone else's.)
 */
export async function fetchVendorListing(vendorId) {
  if (!vendorId) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/vendor-services/vendor/${vendorId}`);
    if (!response.ok) return null;
    const data = await response.json();
    const listing = Array.isArray(data) ? data[0] : data;
    return listing?.id ? listing : null;
  } catch (error) {
    console.warn("Could not load the vendor's listing:", error?.message || error);
    return null;
  }
}
