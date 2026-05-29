import Link from "next/link";

export default function PaymentSuccessPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-6 py-16">
      <div className="space-y-6">
        <p className="text-sm font-medium uppercase tracking-wide text-emerald-700">
          Payment submitted
        </p>
        <h1 className="text-4xl font-semibold text-zinc-950">
          Payment submitted successfully
        </h1>
        <p className="text-base leading-7 text-zinc-600">
          The payment provider is sending confirmation to the backend. This page
          does not update the database or mark the order as paid.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/orders"
            className="rounded-md bg-zinc-950 px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800"
          >
            View orders
          </Link>
          <Link
            href="/"
            className="rounded-md border border-zinc-300 px-5 py-3 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100"
          >
            Back home
          </Link>
        </div>
      </div>
    </main>
  );
}
