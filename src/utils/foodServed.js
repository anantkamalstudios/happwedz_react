/**
 * What food a venue or caterer serves: one setting (Basic Information), read
 * everywhere a non-veg price or menu could show.
 */
export const FOOD_SERVED_OPTIONS = [
  { value: "pure_veg", label: "Pure veg" },
  { value: "veg_and_non_veg", label: "Veg and non-veg" },
  { value: "non_veg", label: "Non-veg only" },
];

const PURE_VEG_VENUES = "Pure Veg Venues";
const VALUES = FOOD_SERVED_OPTIONS.map((o) => o.value);

/** The setting, or what the older profile fields say when it was never chosen. "" = not known. */
export const foodServed = (attributes) => {
  const attrs = attributes || {};
  if (VALUES.includes(attrs.food_served)) return attrs.food_served;
  const answers = [
    attrs.venue_master?.food?.veg_non_veg,
    attrs.caterer_master?.service_type?.veg_non_veg,
  ];
  if (answers.includes("Pure Veg")) return "pure_veg";
  if (answers.includes("Veg + Non-Veg")) return "veg_and_non_veg";
  const facilities = attrs.venue_master?.categories?.facilityBased;
  if (Array.isArray(facilities) && facilities.includes(PURE_VEG_VENUES)) return "pure_veg";
  return "";
};

export const isPureVeg = (attributes) => foodServed(attributes) === "pure_veg";
export const servesVeg = (attributes) => foodServed(attributes) !== "non_veg";
export const servesNonVeg = (attributes) => foodServed(attributes) !== "pure_veg";

/** The non-veg price to show, or null for a pure veg vendor whatever is stored. */
export const shownNonVegPrice = (attributes, price) =>
  servesNonVeg(attributes) ? price || null : null;

/** The same question answered on the older profile form: move the setting with it. */
export const withMasterFoodAnswer = (formData, answer) => {
  const value = { "Pure Veg": "pure_veg", "Veg + Non-Veg": "veg_and_non_veg" }[answer];
  if (value) return withFoodServed(formData, value);
  return { ...formData, attributes: { ...(formData.attributes || {}), food_served: "" } };
};

/**
 * Set it on the storefront form. The older profile answers are kept in step, so
 * the page, the filters and the FAQs all say the same thing. Prices and menus
 * already typed are hidden, not deleted.
 */
export const withFoodServed = (formData, value) => {
  const master = value === "pure_veg" ? "Pure Veg" : value === "veg_and_non_veg" ? "Veg + Non-Veg" : "";
  const next = { ...formData, attributes: { ...(formData.attributes || {}), food_served: value } };

  const sync = (key, change) => {
    const current = formData[key] || formData.attributes?.[key];
    if (!current || !Object.keys(current).length) return;
    next[key] = change(current);
    next.attributes[key] = next[key];
  };
  sync("venue_master", (vm) => {
    const facilities = (vm.categories?.facilityBased || []).filter((f) => f !== PURE_VEG_VENUES);
    if (value === "pure_veg") facilities.push(PURE_VEG_VENUES);
    return {
      ...vm,
      food: { ...(vm.food || {}), veg_non_veg: master },
      categories: { ...(vm.categories || {}), facilityBased: facilities },
    };
  });
  sync("caterer_master", (cm) => ({
    ...cm,
    service_type: { ...(cm.service_type || {}), veg_non_veg: master },
  }));
  return next;
};
