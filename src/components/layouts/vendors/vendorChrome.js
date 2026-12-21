import { createContext, useContext } from "react";

/** The mobile navigation drawer: the header's menu button opens it, the sidebar renders it. */
export const ChromeContext = createContext({ navOpen: false, setNavOpen: () => {} });
export const useVendorChrome = () => useContext(ChromeContext);

/**
 * The vendor's public listing, as couples see it.
 *
 * The row's own `slug` column is what the listing page looks up. `attributes.slug`
 * is a leftover from the import and can be stale ("nikhil-photography" for a row
 * whose slug is "nikhil-photography-nashik-73999"), so it is never used.
 */
export function publicListingPath(service) {
  const target = service?.slug || service?.id;
  return target ? `/details/info/${target}` : null;
}
