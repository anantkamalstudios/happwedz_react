/** Packages and "venue on rent" options as the vendor's form edits and saves them. */

export const newOptionId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const newPackage = () => ({
  id: newOptionId("p"), name: "", price: "", guestsIncluded: "", extraGuestPrice: "", description: "",
});

export const newRental = () => ({
  id: newOptionId("r"), name: "", price: "", areas: "", startTime: "", endTime: "", maxGuests: "",
  inclusions: "", deposit: "",
  outsideCaterer: { allowed: false, charge: "" },
  outsideDecorator: { allowed: false, charge: "" },
});

const filled = (value) => String(value ?? "").trim() !== "";
const rows = (value) =>
  Array.isArray(value) ? value.filter((row) => filled(row?.name) || filled(row?.amount)) : undefined;

const forSaving = (list, prefix, keep) =>
  (Array.isArray(list) ? list : [])
    .map((option, index) => ({
      ...option,
      // The same id every time, so an old package is found again from an enquiry.
      id: option.id || `${prefix}-${index}`,
      charges: rows(option.charges),
      extras: rows(option.extras),
    }))
    .filter(keep);

export const serialisePackages = (list) =>
  forSaving(list, "package", (p) => filled(p.name) || filled(p.price) || filled(p.description));

export const serialiseRentals = (list) =>
  forSaving(list, "rent", (r) => filled(r.name) || filled(r.price));

export const CATERING_COUNTS = [
  ["soups", "Soups"],
  ["starters", "Starters"],
  ["mains", "Main courses"],
  ["sweets", "Sweets"],
  ["others", "Other dishes"],
];

/** What a package includes, as short lines for its card. */
export const packageIncludes = (pack) => {
  const lines = [];
  const decor = [pack?.decor?.style, pack?.decor?.level].filter(filled).join(", ");
  if (decor) lines.push(["Decoration", decor]);
  const food = CATERING_COUNTS.filter(([key]) => Number(pack?.catering?.[key]) > 0)
    .map(([key, label]) => `${pack.catering[key]} ${label.toLowerCase()}`)
    .join(", ");
  if (food) lines.push(["Food", food]);
  if (Number(pack?.rooms) > 0) lines.push(["Rooms", String(pack.rooms)]);
  [["sound", "Sound"], ["lighting", "Lighting"], ["furniture", "Furniture"]].forEach(([key, label]) => {
    if (filled(pack?.inclusions?.[key])) lines.push([label, pack.inclusions[key]]);
  });
  return lines;
};

/** "10:00" → "10:00 am" */
export const clock = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
  if (!match) return "";
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "am" : "pm"}`;
};
