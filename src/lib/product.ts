export const premiumPlan = {
  name: "Premium Plan",
  amount: 50000,
  currency: "MMK",
};

export function formatCurrency(amount: number, currency: string) {
  const zeroDecimalCurrencies = new Set(["MMK", "JPY", "KRW", "VND"]);
  const normalizedCurrency = currency.toUpperCase();
  const displayAmount = zeroDecimalCurrencies.has(normalizedCurrency)
    ? amount
    : amount / 100;

  return new Intl.NumberFormat("en-MM", {
    style: "currency",
    currency: normalizedCurrency,
    maximumFractionDigits: 0,
  }).format(displayAmount);
}
