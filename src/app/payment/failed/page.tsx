import Link from "next/link";

export default function PaymentFailedPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-6 py-16">
      <div className="space-y-6">
        <p className="text-sm font-medium uppercase tracking-wide text-red-700">
          Payment failed
        </p>
        <h1 className="text-4xl font-semibold text-zinc-950">
          Payment was cancelled or failed
        </h1>
        <p className="text-base leading-7 text-zinc-600">
          You can return to the demo and start a new payment. Order status is
          still finalized only by a verified provider callback or inquiry.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-md bg-zinc-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800"
          >
            Try again
          </Link>
          <Link
            href="/orders"
            className="rounded-md border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100"
          >
            View orders
          </Link>
        </div>
      </div>
    </main>
  );
}
