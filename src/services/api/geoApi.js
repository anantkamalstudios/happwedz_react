// Country / city lists from our own API (/geo), replacing countriesnow.space and
// restcountries.com. Results are cached per page load.
import axios from "axios";
import { API_BASE_URL } from "../../config/constants";

const base = `${API_BASE_URL.replace(/\/+$/, "")}/geo`;
let countriesPromise = null;
const citiesCache = new Map();

/** [{ name, iso2, phoneCode, currency, flag }] sorted by name. */
export const getCountries = () => {
  if (!countriesPromise) {
    countriesPromise = axios
      .get(`${base}/countries`)
      .then((res) => (Array.isArray(res.data?.countries) ? res.data.countries : []))
      .catch((err) => {
        countriesPromise = null;
        throw err;
      });
  }
  return countriesPromise;
};

/** City names for a country (name or ISO code), sorted. */
export const getCities = (country = "India") => {
  const key = String(country || "India").toLowerCase();
  if (!citiesCache.has(key)) {
    citiesCache.set(
      key,
      axios
        .get(`${base}/countries/${encodeURIComponent(country || "India")}/cities`)
        .then((res) => (Array.isArray(res.data?.cities) ? res.data.cities : []))
        .catch((err) => {
          citiesCache.delete(key);
          throw err;
        })
    );
  }
  return citiesCache.get(key);
};

/** Countries that have vendors listed: [{ name, iso2, flag, vendors, isHome }]. */
export const getVendorCountries = () =>
  axios
    .get(`${base}/vendor-countries`)
    .then((res) => (Array.isArray(res.data?.countries) ? res.data.countries : []));

export const isIndia = (c) => !c || /^(india|in)$/i.test(String(c).trim());

const rateCache = new Map();
/** 1 INR = rate units of `currency`; null when unavailable. */
export const getRate = (currency) => {
  const key = String(currency || "").toUpperCase();
  if (!key || key === "INR") return Promise.resolve(null);
  if (!rateCache.has(key)) {
    rateCache.set(
      key,
      axios
        .get(`${base}/rate/${key}`)
        .then((res) => Number(res.data?.rate) || null)
        .catch(() => {
          rateCache.delete(key);
          return null;
        })
    );
  }
  return rateCache.get(key);
};
