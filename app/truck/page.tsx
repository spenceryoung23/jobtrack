"use client";
import Link from "next/link";
import { useAppData } from "@/lib/useAppData";
import { categoryBreakdown, receiptsFor, truckMoney } from "@/lib/calc";
import { money } from "@/lib/format";
import { OwnersOnly } from "@/components/AppShell";
import { ReceiptList } from "@/components/ReceiptList";
import { Card, Loading, PageTitle, SectionLabel } from "@/components/ui";
import { ChevronLeftIcon, PlusIcon, TruckIcon } from "@/components/icons";

/** Gas and maintenance receipts that aren't tied to a job. They don't change job profit. */
export default function TruckPage() {
  const data = useAppData();
  if (!data) return <Loading />;
  if (data.role === "worker") return <OwnersOnly what="see truck costs" />;

  const receipts = receiptsFor(data, null);
  const t = truckMoney(data);
  const breakdown = categoryBreakdown(data, null);

  return (
    <>
      <Link href="/" className="-ml-1 mb-1 inline-flex min-h-[44px] items-center gap-1 font-semibold text-brand">
        <ChevronLeftIcon size={20} /> Jobs
      </Link>
      <PageTitle sub="Gas & maintenance. Not counted in job profit.">Truck</PageTitle>

      <section className="mb-4 rounded-3xl bg-brand p-5 text-on-brand shadow-lg shadow-brand/20" aria-label="Truck costs summary">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold opacity-80">
              <TruckIcon size={16} /> This month
            </div>
            <div data-testid="truck-month" className="mt-1 text-4xl font-bold tracking-tight tabular">
              {money(t.thisMonth)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-semibold opacity-80">All time</div>
            <div data-testid="truck-total" className="mt-1 text-xl font-bold tabular">
              {money(t.total)}
            </div>
          </div>
        </div>
      </section>

      {breakdown.length > 0 && (
        <Card className="mb-4">
          <ul className="flex flex-col gap-2 text-[16px]">
            {breakdown.map((b) => (
              <li key={b.category} className="flex justify-between">
                <span className="text-muted">{b.category}</span>
                <span className="font-semibold tabular">{money(b.amount)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Link
        href="/receipt?job=truck"
        className="mb-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-on-brand shadow-sm shadow-brand/20 active:bg-brand-dark"
      >
        <PlusIcon size={20} /> Add truck receipt
      </Link>

      <section className="mb-6">
        <SectionLabel right={money(t.total)}>Receipts · {receipts.length}</SectionLabel>
        <ReceiptList data={data} receipts={receipts} here={null} empty="No truck receipts yet. Add gas fill-ups, oil changes and repairs here." />
      </section>
    </>
  );
}
