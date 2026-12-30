/** Is this listing a venue (somewhere a couple can visit)? */
export const isVenueListing = (listing) =>
  [listing?.attributes?.vendor_type, listing?.vendor?.vendorType?.name, listing?.subcategory?.name].some((name) =>
    /venue|banquet|lawn|farmhouse|resort|marriage hall|marriage garden/i.test(String(name || "")),
  );
