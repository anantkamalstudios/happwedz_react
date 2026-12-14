import { createContext, useContext } from "react";

/** The mobile navigation drawer: the header's menu button opens it, the sidebar renders it. */
export const ChromeContext = createContext({ navOpen: false, setNavOpen: () => {} });
export const useVendorChrome = () => useContext(ChromeContext);

/** The vendor's public listing, as couples see it. */
export function publicListingPath(service) {
  const target = service?.attributes?.slug || service?.id;
  return target ? `/details/info/${target}` : null;
}
