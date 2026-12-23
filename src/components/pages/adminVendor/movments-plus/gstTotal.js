// What checkout charges, in rupees: the price plus GST once HappyWedz is
// registered. Worked in paise, the same way the server does (services/gst.js
// chargeAmountForPlan), so the total shown here is the total charged.
export const withGst = (price, gst) => {
  const basePaise = Math.round(Number(price) * 100);
  if (!Number.isFinite(basePaise) || basePaise <= 0) return 0;
  const rate = gst?.exclusive ? Number(gst.rate) : 0;
  if (!Number.isFinite(rate) || rate <= 0) return basePaise / 100;
  return (basePaise + Math.round((basePaise * Math.round(rate * 100)) / 10000)) / 100;
};
