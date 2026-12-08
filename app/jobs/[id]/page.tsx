"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useAppData } from "@/lib/useAppData";
import { categoryBreakdown, hourCost, hoursFor, jobMoney, marginText, receiptsFor } from "@/lib/calc";
import { money, shortDate } from "@/lib/format";
import {
  deleteHours,
  deleteJob,
  deleteReceipt,
  StoreError,
  updateHours,
  updateJob,
  updateReceipt,
} from "@/lib/store";
import { toast } from "@/lib/toast";
import type { HourEntry, Receipt } from "@/lib/types";
import { JobForm, parseMoney } from "@/components/JobForm";
import { ReceiptForm } from "@/components/ReceiptForm";
import { HoursForm } from "@/components/HoursForm";
import { Button, Card, ConfirmButton, IconTile, inputClass, Loading, MarginPill, SectionLabel, Sheet, StatusBadge } from "@/components/ui";
import {
  CheckIcon,
  ChevronLeftIcon,
  MapPinIcon,
  PencilIcon,
  PlusIcon,
  ReceiptIcon,
  TrendDownIcon,
  TrendUpIcon,
  XIcon,
} from "@/components/icons";

function guard(fn: () => void) {
  try {
    fn();
    return true;
  } catch (e) {
    toast(e instanceof StoreError ? e.message : "Could not save. Try again.", "error");
    return false;
  }
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAppData();
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState("");
  const [editJob, setEditJob] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [entry, setEntry] = useState<HourEntry | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  if (!data) return <Loading />;
  const job = data.jobs.find((j) => j.id === id);
  if (!job) {
    return (
      <Card className="text-center">
        <p className="mb-4 text-lg">This job doesn’t exist anymore.</p>
        <Link href="/" className="font-semibold text-brand">
          ← Back to jobs
        </Link>
      </Card>
    );
  }

  if (data.role === "worker") {
    const mine = hoursFor(data, job.id);
    return (
      <>
        <Link href="/" className="-ml-2 mb-1 inline-flex min-h-[48px] items-center gap-0.5 px-2 text-[15px] font-semibold text-brand">
          <ChevronLeftIcon size={20} /> Jobs
        </Link>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight">{job.name}</h1>
        <Card className="mt-3 mb-4">
          <div className="text-xs font-bold tracking-wider text-muted uppercase">Customer</div>
          <div className="text-[17px] font-semibold">{job.customer || "—"}</div>
          {job.address && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(job.address)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 flex min-h-[48px] items-center gap-2 font-semibold text-brand"
            >
              <MapPinIcon size={18} /> {job.address}
            </a>
          )}
        </Card>
        <Link
          href={`/hours?job=${job.id}`}
          className="mb-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-on-brand shadow-sm shadow-brand/20"
        >
          <PlusIcon size={20} /> Log hours on this job
        </Link>
        <SectionLabel right={`${mine.reduce((s, h) => s + h.hours, 0)} hrs`}>Your hours</SectionLabel>
        {mine.length === 0 ? (
          <Card className="text-muted">You haven’t logged hours here yet.</Card>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            {mine.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => setEntry(h)} className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 text-left active:bg-slate-50">
                  <span>
                    {shortDate(h.date)}
                    {h.note ? <span className="text-muted"> · {h.note}</span> : null}
                  </span>
                  <span className="font-bold tabular">{h.hours} h</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Sheet open={!!entry} title="Edit hours" onClose={() => setEntry(null)}>
          {entry && (
            <HoursForm
              key={entry.id}
              data={data}
              initial={entry}
              onSave={(input) => {
                if (guard(() => updateHours(entry.id, input))) {
                  setEntry(null);
                  toast("Hours saved");
                }
              }}
              onDelete={() => {
                deleteHours(entry.id);
                setEntry(null);
                toast("Hours deleted");
              }}
            />
          )}
        </Sheet>
      </>
    );
  }

  const m = jobMoney(data, job);
  const receipts = receiptsFor(data, job.id);
  const hours = hoursFor(data, job.id);
  const breakdown = categoryBreakdown(data, job.id);
  const positive = m.profit >= 0;
  const workerName = (wid: string) => data.workers.find((w) => w.id === wid)?.name ?? "Removed worker";

  // Costs vs price bar: scale to whichever is larger.
  const scale = Math.max(m.price, m.spent, 1);
  const matPct = (m.materials / scale) * 100;
  const labPct = (m.labor / scale) * 100;
  const pricePct = (m.price / scale) * 100;

  function savePrice() {
    const p = parseMoney(priceDraft);
    if (p === null || p < 0) return;
    if (guard(() => updateJob(job!.id, { price: p }))) {
      setEditingPrice(false);
      toast("Price updated");
    }
  }

  return (
    <>
      <Link href="/" className="-ml-2 mb-1 inline-flex min-h-[48px] items-center gap-0.5 px-2 text-[15px] font-semibold text-brand">
        <ChevronLeftIcon size={20} /> Jobs
      </Link>

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight">{job.name}</h1>
          <p className="mt-1 flex items-center gap-1 text-[15px] text-muted">
            <MapPinIcon size={16} className="shrink-0" />
            <span className="truncate">
              {job.customer}
              {job.customer && job.address ? " · " : ""}
              {job.address}
            </span>
          </p>
        </div>
        <StatusBadge status={job.status} />
      </div>

      {/* Big profit number */}
      <Card className="mb-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold tracking-wider text-muted uppercase">{positive ? "Profit" : "Loss"}</div>
            <div data-testid="job-profit" className={`mt-1 text-[44px] leading-none font-bold tracking-tight tabular ${positive ? "text-profit" : "text-loss"}`}>
              {money(m.profit)}
            </div>
          </div>
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${positive ? "bg-emerald-50 text-profit" : "bg-red-50 text-loss"}`}>
            {positive ? <TrendUpIcon /> : <TrendDownIcon />}
          </span>
        </div>
        <div className="mt-2">
          <MarginPill positive={positive}>{marginText(m.margin)}</MarginPill>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3">
          <div>
            <div className="text-xs font-semibold tracking-wide text-muted uppercase">Job price</div>
            {!editingPrice && (
              <button
                type="button"
                onClick={() => {
                  setPriceDraft(job.price.toFixed(2));
                  setEditingPrice(true);
                }}
                className="-ml-1 flex min-h-[48px] items-center gap-1 rounded-lg px-1 text-[17px] font-bold text-brand tabular"
                aria-label="Edit job price"
              >
                {money(m.price, { cents: false })} <PencilIcon size={15} />
              </button>
            )}
          </div>
          <div>
            <div className="text-xs font-semibold tracking-wide text-muted uppercase">Materials</div>
            <div className="py-3 text-[17px] font-bold tabular">{money(m.materials, { cents: false })}</div>
          </div>
          <div>
            <div className="text-xs font-semibold tracking-wide text-muted uppercase">Labor · {m.laborHours}h</div>
            <div className="py-3 text-[17px] font-bold tabular">{money(m.labor, { cents: false })}</div>
          </div>
        </div>
        {editingPrice && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              savePrice();
            }}
          >
            <input
              aria-label="Job price"
              className={`${inputClass} flex-1 text-xl font-bold`}
              inputMode="decimal"
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              autoFocus
            />
            <Button type="submit">Save</Button>
            <Button variant="secondary" onClick={() => setEditingPrice(false)} aria-label="Cancel">
              <XIcon size={20} />
            </Button>
          </form>
        )}
      </Card>

      {/* Costs vs price bar */}
      <Card className="mb-3">
        <div className="mb-3 flex items-baseline justify-between text-[15px]">
          <span className="font-bold">Costs vs price</span>
          <span className="text-muted tabular">
            {money(m.spent, { cents: false })} of {money(m.price, { cents: false })}
          </span>
        </div>
        <div className="relative h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Costs ${money(m.spent)} versus price ${money(m.price)}`}>
          <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${matPct}%` }} />
          <div className="absolute inset-y-0 bg-accent" style={{ left: `${matPct}%`, width: `${labPct}%` }} />
          {m.spent > m.price && <div className="absolute inset-y-0 right-0 bg-loss" style={{ left: `${pricePct}%` }} />}
          <div className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `calc(${pricePct}% - 2px)` }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-slate-600">
          <Legend color="bg-brand" label="Materials" />
          <Legend color="bg-accent" label="Labor" />
          <Legend color="bg-ink" label="Job price" />
          {m.spent > m.price && <Legend color="bg-loss" label="Over price" />}
        </div>
      </Card>

      {/* Category breakdown */}
      <Card className="mb-4">
        <h2 className="mb-1 text-[15px] font-bold">Spending by category</h2>
        {breakdown.length === 0 ? (
          <p className="py-2 text-muted">Nothing spent yet.</p>
        ) : (
          <ul className="tabular">
            {breakdown.map((b) => (
              <li key={b.category} className="flex justify-between border-b border-line py-2.5 text-[16px] last:border-0">
                <span>{b.category}</span>
                <span className="font-semibold">{money(b.amount)}</span>
              </li>
            ))}
            <li className="mt-1 flex justify-between border-t-2 border-ink pt-2.5 text-[17px] font-bold">
              <span>Total spent</span>
              <span>{money(m.spent)}</span>
            </li>
          </ul>
        )}
      </Card>

      <div className="mb-5 grid grid-cols-2 gap-2">
        <Link href={`/receipt?job=${job.id}`} className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-on-brand shadow-sm shadow-brand/20 active:bg-brand-dark">
          <PlusIcon size={20} /> Receipt
        </Link>
        <Link href={`/hours?job=${job.id}`} className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-white font-semibold text-ink ring-1 ring-line active:bg-slate-50">
          <PlusIcon size={20} /> Hours
        </Link>
      </div>

      {/* Receipts */}
      <section className="mb-5">
        <SectionLabel right={money(m.materials)}>Receipts · {receipts.length}</SectionLabel>
        {receipts.length === 0 ? (
          <Card className="text-muted">No receipts yet.</Card>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            {receipts.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setReceipt(r)} className="flex min-h-[72px] w-full items-center gap-3 p-3 text-left active:bg-slate-50">
                  {r.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.image} alt="" className="h-14 w-12 flex-none rounded-lg object-cover ring-1 ring-line" />
                  ) : (
                    <IconTile tone="slate">
                      <ReceiptIcon size={20} />
                    </IconTile>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-semibold">{r.vendor}</div>
                    <div className="truncate text-sm text-muted">
                      {shortDate(r.date)} · {r.splits?.length ? `Split (${r.splits.length})` : r.category}
                    </div>
                  </div>
                  <div className="text-[16px] font-bold tabular">{money(r.total)}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Hours */}
      <section className="mb-6">
        <SectionLabel right={money(m.labor)}>Hours · {m.laborHours}h</SectionLabel>
        {hours.length === 0 ? (
          <Card className="text-muted">No hours logged yet.</Card>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            {hours.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => setEntry(h)} className="flex min-h-[64px] w-full items-center gap-3 p-3 text-left active:bg-slate-50">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                    {initialsOf(workerName(h.workerId))}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-semibold">{workerName(h.workerId)}</div>
                    <div className="truncate text-sm text-muted">
                      {shortDate(h.date)} · {h.hours} hrs × ${h.rate}
                      {h.note ? ` · ${h.note}` : ""}
                    </div>
                  </div>
                  <div className="text-[16px] font-bold tabular">{money(hourCost(h))}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <Button variant="secondary" onClick={() => setEditJob(true)}>
          <PencilIcon size={18} /> Edit job details
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            if (guard(() => updateJob(job.id, { status: job.status === "active" ? "done" : "active" })))
              toast(job.status === "active" ? "Marked done" : "Reopened");
          }}
        >
          {job.status === "active" ? (
            <>
              <CheckIcon size={18} /> Mark job done
            </>
          ) : (
            "Reopen job"
          )}
        </Button>
      </div>

      <Sheet open={editJob} title="Edit job" onClose={() => setEditJob(false)}>
        <JobForm
          initial={job}
          onSave={(input) => {
            if (guard(() => updateJob(job.id, input))) {
              setEditJob(false);
              toast("Job saved");
            }
          }}
        />
        <p className="mt-6 mb-2 text-sm text-muted">Deleting a job also deletes its receipts and hours.</p>
        <ConfirmButton
          className="w-full"
          confirmLabel="Tap again to delete job"
          onConfirm={() => {
            deleteJob(job.id);
            toast("Job deleted");
            router.push("/");
          }}
        >
          Delete job
        </ConfirmButton>
      </Sheet>

      <Sheet open={!!receipt} title="Edit receipt" onClose={() => setReceipt(null)}>
        {receipt && (
          <>
            {receipt.image && (
              <button type="button" onClick={() => setPhoto(receipt.image!)} className="mb-4 block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={receipt.image} alt="Receipt photo" className="mx-auto max-h-56 rounded-xl object-contain ring-1 ring-line" />
                <span className="mt-1 block text-sm text-muted">Tap to enlarge</span>
              </button>
            )}
            <ReceiptForm
              key={receipt.id}
              data={data}
              initial={receipt}
              onSave={(input) => {
                if (guard(() => updateReceipt(receipt.id, input))) {
                  setReceipt(null);
                  toast("Receipt saved");
                  if (input.jobId !== job.id) router.push(`/jobs/${input.jobId}`);
                }
              }}
              onDelete={() => {
                deleteReceipt(receipt.id);
                setReceipt(null);
                toast("Receipt deleted");
              }}
            />
          </>
        )}
      </Sheet>

      <Sheet open={!!entry} title="Edit hours" onClose={() => setEntry(null)}>
        {entry && (
          <HoursForm
            key={entry.id}
            data={data}
            initial={entry}
            onSave={(input) => {
              if (guard(() => updateHours(entry.id, input))) {
                setEntry(null);
                toast("Hours saved");
              }
            }}
            onDelete={() => {
              deleteHours(entry.id);
              setEntry(null);
              toast("Hours deleted");
            }}
          />
        )}
      </Sheet>

      {photo && (
        <button type="button" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-2" onClick={() => setPhoto(null)} aria-label="Close photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Receipt photo" className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </>
  );
}

function initialsOf(name: string) {
  return name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
