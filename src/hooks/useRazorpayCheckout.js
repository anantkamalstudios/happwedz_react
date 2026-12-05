import { useCallback, useRef, useState } from "react";
import vendorSubscriptionApi from "../services/api/vendorSubscriptionApi";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let scriptPromise = null;

function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${CHECKOUT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => reject(new Error("script failed")));
      return;
    }
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Could not load the payment window. Check your connection."));
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

/** Paid checkout only. Free trials never enter Razorpay. */
export default function useRazorpayCheckout({ onSuccess, onError } = {}) {
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("");
  const [activePlanId, setActivePlanId] = useState(null);
  const inFlight = useRef(false);

  const fail = useCallback(
    (message) => {
      setProcessing(false);
      inFlight.current = false;
      setStatus("");
      setActivePlanId(null);
      onError?.(message);
    },
    [onError]
  );

  const startCheckout = useCallback(
    async (plan) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setProcessing(true);
      setActivePlanId(plan?.id ?? null);
      try {
        setStatus("Preparing your payment...");
        await loadRazorpayScript();
        const order = await vendorSubscriptionApi.createOrder(plan.id);
        setStatus("Opening payment window...");
        const rzp = new window.Razorpay({
          key: order.razorpayKeyId,
          amount: order.order.amount,
          currency: order.order.currency,
          order_id: order.order.id,
          name: "HappyWedz",
          description: `${order.plan.name} plan`,
          image: "https://happywedz-s3-bucket.s3.ap-south-1.amazonaws.com/uploads/logo/happyWedz.png",
          prefill: order.prefill,
          theme: { color: "#E91E63" },
          modal: {
            ondismiss: () => fail("Payment window closed. If money was deducted, your plan will activate automatically within a few minutes."),
          },
          handler: async (response) => {
            try {
              setStatus("Confirming your payment...");
              const result = await vendorSubscriptionApi.verify(response);
              setProcessing(false);
              inFlight.current = false;
              setStatus("");
              setActivePlanId(null);
              onSuccess?.(result);
            } catch (err) {
              fail(err.response?.data?.message || "Your payment went through but we could not confirm it here. It will be activated automatically.");
            }
          },
        });
        rzp.on("payment.failed", (response) => fail(response?.error?.description || "The payment did not go through. No money has been taken."));
        rzp.open();
      } catch (err) {
        fail(err.response?.data?.message || err.message || "Could not start the payment. Please try again.");
      }
    },
    [fail, onSuccess]
  );

  return { startCheckout, processing, status, activePlanId };
}
