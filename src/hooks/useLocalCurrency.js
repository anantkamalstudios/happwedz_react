// For vendors outside India: their currency and today's INR rate, so INR
// prices can also be shown approximately in their own money. Display only.
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getCountries, getRate, isIndia } from "../services/api/geoApi";

const useLocalCurrency = () => {
  const country = useSelector((s) => s.vendorAuth?.vendor?.country);
  const [local, setLocal] = useState(null); // { currency, rate }

  useEffect(() => {
    if (isIndia(country)) {
      setLocal(null);
      return undefined;
    }
    let cancelled = false;
    getCountries()
      .then((list) => list.find((c) => c.name === country || c.iso2 === country))
      .then(async (found) => {
        const currency = found?.currency;
        const rate = currency ? await getRate(currency) : null;
        if (!cancelled) setLocal(rate ? { currency, rate } : null);
      })
      .catch(() => !cancelled && setLocal(null));
    return () => {
      cancelled = true;
    };
  }, [country]);

  /** "≈ $60" for an INR amount, or "" when not applicable. */
  const approx = (inr) => {
    const n = Number(inr);
    if (!local || !Number.isFinite(n) || n <= 0) return "";
    try {
      return (
        "≈ " +
        new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: local.currency,
          maximumFractionDigits: 0,
        }).format(n * local.rate)
      );
    } catch {
      return `≈ ${Math.round(n * local.rate)} ${local.currency}`;
    }
  };

  return { local, approx };
};

export default useLocalCurrency;
