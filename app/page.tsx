"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppData } from "@/lib/useAppData";
import { jobMoney, marginText, truckMoney } from "@/lib/calc";
import { money } from "@/lib/format";
import { addJob, StoreError } from "@/lib/store";
import { toast } from "@/lib/toast";
import { JobForm } from "@/components/JobForm";
import { BriefcaseIcon, ChevronRightIcon, MapPinIcon, PlusIcon, TrendDownIcon, TrendUpIcon, TruckIcon } from "@/components/icons";
import { Button, Card, IconTile, Loading, MarginPill, PageTitle, Sheet, StatusBadge } from "@/components/ui";

type Filter = "all" | "active" | "done";

export default function JobsPage() {
  const data = useAppData();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  if (!data) return <Loading />;
  if (data.role === "worker") return <WorkerJobs />;

  const counts = {
    all: data.jobs.length,
    active: data.jobs.filter((j) => j.status === "active").length,
    done: data.jobs.filter((j) => j.status === "done").length,
  };
  const jobs = [...data.jobs]
    .filter((j) => filter === "all" || j.status === filter)
    .sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === "active" ? -1 : 1));

  const active = data.jobs.filter((j) => j.status === "active").map((j) => jobMoney(data, j));
  const activeProfit = active.reduce((s, t) => s + t.profit, 0);
  const activePrice = active.reduce((s, t) => s + t.price, 0);
  const activeSpent = active.reduce((s, t) => s + t.spent, 0);
  const truck = truckMoney(data);
  const spentPct = activePrice > 0 ? Math.min(100, (activeSpent / activePrice) * 100) : 0;

  return (
    <>
      <PageTitle
        sub={`${counts.active} active · ${counts.done} done`}
        right={
          <Button onClick={() => setCreating(true)} className="px-4">
            <PlusIcon size={20} /> New Job
          </Button>
        }
      >
        Jobs
      </PageTitle>

      {active.length > 0 && (
        <section className="mb-4 rounded-3xl bg-brand p-5 text-on-brand shadow-lg shadow-brand/20" aria-label="Active jobs summary">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold opacity-80">
                {activeProfit >= 0 ? <TrendUpIcon size={16} /> : <TrendDownIcon size={16} />}
                Profit on active jobs
              </div>
              <div data-testid="active-profit" className="mt-1 text-4xl font-bold tracking-tight tabular">
                {money(activeProfit, { cents: false })}
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold opacity-80">Job value</div>
              <div className="mt-1 text-xl font-bold tabular">{money(activePrice, { cents: false })}</div>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-accent" style={{ width: `${spentPct}%` }} />
          </div>
          <div className="mt-2 text-sm opacity-80 tabular">
            {money(activeSpent, { cents: false })} spent · {spentPct.toFixed(0)}% of job value
          </div>
        </section>
      )}

      <Link
        href="/truck"
        className="mb-4 flex min-h-[64px] items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-line transition active:scale-[.99] active:bg-slate-50"
      >
        <IconTile tone="slate">
          <TruckIcon size={22} />
        </IconTile>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold">Truck</span>
          <span className="block truncate text-sm text-muted">Gas & maintenance</span>
        </span>
        <span className="text-right">
          <span data-testid="home-truck-month" className="block text-[16px] font-bold tabular">{money(truck.thisMonth)}</span>
          <span className="block text-xs text-muted">this month</span>
        </span>
        <ChevronRightIcon className="text-slate-300" />
      </Link>

      {data.jobs.length > 0 && (
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Filter jobs">
          {(["all", "active", "done"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`min-h-[48px] shrink-0 rounded-full px-4 text-[15px] font-semibold transition ${
                filter === f ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line"
              }`}
            >
              {f === "all" ? "All" : f === "active" ? "Active" : "Done"} <span className={filter === f ? "opacity-70" : "text-muted"}>{counts[f]}</span>
            </button>
          ))}
        </div>
      )}

      {data.jobs.length === 0 && (
        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <IconTile size="lg">
            <BriefcaseIcon />
          </IconTile>
          <p className="text-lg font-bold">No jobs yet</p>
          <p className="max-w-xs text-muted">Add your first job, then snap receipts and log hours against it.</p>
          <Button onClick={() => setCreating(true)}>
            <PlusIcon size={20} /> New Job
          </Button>
        </Card>
      )}

      <ul className="flex flex-col gap-3">
        {jobs.map((job) => {
          const m = jobMoney(data, job);
          const positive = m.profit >= 0;
          return (
            <li key={job.id}>
              <Link
                href={`/jobs/${job.id}`}
                className="block rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-line transition active:scale-[.99] active:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[17px] leading-snug font-bold">{job.name}</h2>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted">
                      <MapPinIcon size={14} className="shrink-0" />
                      <span className="truncate">
                        {job.customer}
                        {job.customer && job.address ? " · " : ""}
                        {job.address}
                      </span>
                    </p>
                  </div>
                  <StatusBadge status={job.status} />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2 border-t border-line pt-3">
                  <div className="flex gap-5">
                    <Stat label="Price" value={money(m.price, { cents: false })} />
                    <Stat label="Spent" value={money(m.spent, { cents: false })} />
                  </div>
                  <div className="flex items-center gap-1 text-right">
                    <div>
                      <div className={`text-2xl leading-tight font-bold tabular ${positive ? "text-profit" : "text-loss"}`}>
                        {money(m.profit, { cents: false })}
                      </div>
                      <MarginPill positive={positive}>{marginText(m.margin)}</MarginPill>
                    </div>
                    <ChevronRightIcon size={20} className="-mr-1 text-slate-300" />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <Sheet open={creating} title="New job" onClose={() => setCreating(false)}>
        <JobForm
          saveLabel="Create job"
          onSave={(input) => {
            try {
              const job = addJob(input);
              setCreating(false);
              toast("Job created");
              router.push(`/jobs/${job.id}`);
            } catch (e) {
              toast(e instanceof StoreError ? e.message : "Could not save job. Try again.", "error");
            }
          }}
        />
      </Sheet>
    </>
  );
}

/** Workers see active jobs with where to go, and nothing about money. */
function WorkerJobs() {
  const data = useAppData()!;
  const jobs = data.jobs.filter((j) => j.status === "active");
  const mine = (jobId: string) => data.hours.filter((h) => h.jobId === jobId).reduce((s, h) => s + h.hours, 0);
  return (
    <>
      <PageTitle sub={`${jobs.length} active ${jobs.length === 1 ? "job" : "jobs"}`}>Jobs</PageTitle>
      {jobs.length === 0 && <Card className="py-8 text-center text-muted">No active jobs right now.</Card>}
      <ul className="flex flex-col gap-3">
        {jobs.map((job) => (
          <li key={job.id}>
            <Link
              href={`/jobs/${job.id}`}
              className="block rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-line active:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[17px] leading-snug font-bold">{job.name}</h2>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                    <MapPinIcon size={14} className="shrink-0" />
                    <span className="truncate">
                      {job.customer}
                      {job.customer && job.address ? " · " : ""}
                      {job.address}
                    </span>
                  </p>
                </div>
                <ChevronRightIcon size={20} className="mt-1 shrink-0 text-slate-300" />
              </div>
              <p className="mt-3 border-t border-line pt-3 text-sm font-semibold text-slate-600">Your hours on this job: {mine(job.id)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</div>
      <div className="text-[17px] font-bold tabular">{value}</div>
    </div>
  );
}
