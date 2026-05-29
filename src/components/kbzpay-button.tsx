"use client";

import { useState } from "react";

type PaymentResponse = {
  orderId?: string;
  invoiceNo?: string;
  paymentToken?: string;
  deeplink?: string;
  redirectUrl?: string;
  error?: string;
};

export function KBZPayButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePayment() {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/payments/local/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await response.json()) as PaymentResponse;
      const paymentUrl = data.deeplink ?? data.redirectUrl;

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to create payment");
      }

      if (!paymentUrl) {
        throw new Error("Payment URL was not returned by the provider");
      }

      window.location.assign(paymentUrl);
    } catch (paymentError) {
      setError(
        paymentError instanceof Error
          ? paymentError.message
          : "Unable to start payment",
      );
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handlePayment}
        disabled={isLoading}
        className="inline-flex h-11 w-full items-center justify-center rounded-md bg-zinc-950 px-5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-400 sm:w-auto"
      >
        {isLoading ? "Creating payment..." : "Pay with KBZPay"}
      </button>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
