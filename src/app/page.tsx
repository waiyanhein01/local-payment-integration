import Link from "next/link";

import { KBZPayButton } from "@/components/kbzpay-button";
import { formatCurrency, premiumPlan } from "@/lib/product";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-50 px-6 py-12 text-zinc-950">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-10">
        <nav className="flex items-center justify-between">
          <span className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Myanmar Local Payment Demo
          </span>
          <Link
            href="/orders"
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-white"
          >
            Orders
          </Link>
        </nav>

        <section className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-5 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
              One-time plan
            </p>
            <div className="space-y-3">
              <h1 className="text-4xl font-semibold tracking-tight">
                {premiumPlan.name}
              </h1>
              <p className="max-w-xl text-base leading-7 text-zinc-600">
                A compact demo of creating a pending order, redirecting through
                KBZPay or 2C2P, and updating the database only from a verified
                backend callback or inquiry.
              </p>
            </div>
            <KBZPayButton />
          </div>

          <aside className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-zinc-500">Today&apos;s total</p>
            <p className="mt-3 text-4xl font-semibold">
              {formatCurrency(premiumPlan.amount, premiumPlan.currency)}
            </p>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Status before payment</dt>
                <dd className="font-medium text-zinc-900">PENDING</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-zinc-500">Final status source</dt>
                <dd className="font-medium text-zinc-900">Callback</dd>
              </div>
            </dl>
          </aside>
        </section>

        <div className="rounded-lg border border-zinc-200 bg-white p-5 text-sm leading-6 text-zinc-600">
          Provider credentials stay on the backend. The success page never marks
          an order as paid; only a signed callback or transaction inquiry can do
          that.
        </div>
      </div>
    </main>
  );
}
