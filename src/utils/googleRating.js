/**
 * The Google rating a vendor saved in Contact Details, or null. It is shown only
 * with a link to their Google page, so couples can check it there.
 */
const GOOGLE_HOST = /^(?:(?:www|maps|search)\.)?google\.(?:com|co\.in|[a-z]{2,3})$|^(?:maps\.app\.goo\.gl|goo\.gl|g\.page|g\.co|share\.google)$/i;

export function googleLink(value) {
  try {
    const url = new URL(String(value ?? "").trim());
    return url.protocol === "https:" && GOOGLE_HOST.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
}

export function googleRating(attributes) {
  const saved = attributes?.google_rating;
  const rating = Number(saved?.rating);
  const reviews = Math.floor(Number(String(saved?.reviews ?? "").replace(/,/g, "")));
  const url = googleLink(saved?.url);
  if (!url || !(rating >= 1 && rating <= 5) || !(reviews > 0)) return null;
  return { rating: rating.toFixed(1), reviews, url };
}

/** What is wrong with a half-filled rating, for the vendor's form; "" when fine or empty. */
export function googleRatingProblem(saved) {
  const filled = [saved?.rating, saved?.reviews, saved?.url].filter((v) => String(v ?? "").trim() !== "").length;
  if (!filled) return "";
  if (String(saved?.url ?? "").trim() && !googleLink(saved.url)) return "Paste the link of your Google Maps page. It starts with https://";
  if (googleRating({ google_rating: saved })) return "";
  return "Fill in all three: a rating from 1 to 5, the number of reviews, and the link. Until then it is not shown.";
}
