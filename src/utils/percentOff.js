/** Whole percent saved, or 0 when it is under 1% or the prices do not make sense. */
export const percentOff = (price, originalPrice) => {
  const now = Number(price);
  const before = Number(originalPrice);
  if (!(now > 0) || !(before > now)) return 0;
  return Math.floor(((before - now) / before) * 100 + 1e-9);
};
