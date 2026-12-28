import { formatRupees, readAmount } from "./guestPricing";

const clean = (value) => String(value ?? "").trim();

export const formatSavedPrice = (value) => {
  const amount = readAmount(value);
  if (amount !== null) return formatRupees(amount);
  return clean(value).replace(/\b(?:rs\.?|inr)\s*/gi, "").trim();
};

export const formatAdvance = (value) => {
  const raw = clean(value);
  if (!raw) return "";
  const percent = raw.match(/(?:0\s*[-–]\s*)?(\d+(?:\.\d+)?)\s*%/);
  if (percent) return `${percent[1]}%`;
  return raw;
};

export const cateringPolicySentence = (value, venueName) => {
  const policy = clean(value);
  const normalized = policy.toLowerCase().replace(/[_-]+/g, " ");
  if (normalized === "both" || (normalized.includes("in house") && normalized.includes("outside"))) {
    return `Both in-house and outside caterers are allowed at ${venueName}.`;
  }
  if (normalized.includes("not allowed") || normalized === "no") {
    return `Outside catering is not allowed at ${venueName}.`;
  }
  return `Outside catering at ${venueName}: ${policy}.`;
};
