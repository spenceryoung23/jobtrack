"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/useAppData";
import { hourCost } from "@/lib/calc";
import { money, shortDate, startOfWeek } from "@/lib/format";
import { addHours, StoreError } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { HourEntry } from "@/lib/types";
import { HoursForm, type HoursInput } from "@/components/HoursForm";
import { Button, Card, Loading, PageTitle, SectionLabel } from "@/components/ui";
import { CheckCircleIcon } from "@/components/icons";

export default function HoursPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LogHours />
    </Suspense>
  );
}

function LogHours() {
  const data = useAppData();
  const params = useSearchParams();
  const [formKey, setFormKey] = useState(0);
  const [saved, setSaved] = useState<HourEntry | null>(null);
  const [last, setLast] = useState<Partial<HoursInput>>({});
  if (!data) return <Loading />;

  const presetJob = params.get("job");
  const initialJob = last.jobId ?? (presetJob && data.jobs.some((j) => j.id === presetJob) ? presetJob : undefined);

  const weekStart = startOfWeek();
  const thisWeek = data.hours.filter((h) => h.date >= weekStart);
  const byJob = data.jobs
    .map((job) => {
      const entries = thisWeek.filter((h) => h.jobId === job.id).sort((a, b) => b.date.localeCompare(a.date));
      return {
        job,
        entries,
        hours: entries.reduce((s, h) => s + h.hours, 0),
        cost: entries.reduce((s, h) => s + hourCost(h), 0),
      };
    })
    .filter((g) => g.entries.length > 0);
  const weekHours = thisWeek.reduce((s, h) => s + h.hours, 0);
  const weekCost = thisWeek.reduce((s, h) => s + hourCost(h), 0);
  const workerName = (id: string) => data.workers.find((w) => w.id === id)?.name ?? "Removed worker";

  function save(input: HoursInput) {
    try {
      const entry = addHours(input);
      setSaved(entry);
      setLast({ jobId: input.jobId, date: input.date });
      toast(`${input.hours} hrs saved`);
    } catch (e) {
      toast(e instanceof StoreError ? e.message : "Could not save hours. Try again.", "error");
    }
  }

  return (
    <>
      <PageTitle sub="Labor cost is added to the job automatically">Log Hours</PageTitle>

      {saved ? (
        <Card className="flex flex-col items-center gap-3 py-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-profit">
            <CheckCircleIcon size={34} />
          </span>
          <p className="text-xl font-bold">
            {saved.hours} hrs for {workerName(saved.workerId)} saved
          </p>
          <p className="text-muted tabular">
            {data.jobs.find((j) => j.id === saved.jobId)?.name} · {money(hourCost(saved))}
          </p>
          <div className="mt-2 grid w-full grid-cols-2 gap-2">
            <Button
              onClick={() => {
                setSaved(null);
                setFormKey((k) => k + 1);
              }}
            >
              Log another
            </Button>
            <Link
              href={`/jobs/${saved.jobId}`}
              className="flex min-h-[52px] items-center justify-center rounded-xl bg-white font-semibold ring-1 ring-line active:bg-slate-50"
            >
              View job
            </Link>
          </div>
        </Card>
      ) : (
        <HoursForm key={formKey} data={data} initial={{ jobId: initialJob, date: last.date }} onSave={save} />
      )}

      <section className="mt-8">
        <SectionLabel right={`${weekHours} hrs · ${money(weekCost, { cents: false })}`}>This week</SectionLabel>
        {byJob.length === 0 ? (
          <Card className="text-muted">No hours logged since Monday.</Card>
        ) : (
          <div className="flex flex-col gap-3">
            {byJob.map((g) => (
              <div key={g.job.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
                <Link href={`/jobs/${g.job.id}`} className="flex min-h-[56px] items-center justify-between gap-2 border-b border-line px-4 py-2 active:bg-slate-50">
                  <span className="min-w-0 truncate text-[16px] font-bold">{g.job.name}</span>
                  <span className="flex-none text-right text-[15px] font-semibold tabular">
                    {g.hours} hrs · {money(g.cost, { cents: false })}
                  </span>
                </Link>
                <ul className="py-1">
                  {g.entries.map((h) => (
                    <li key={h.id} className="flex justify-between px-4 py-1.5 text-[15px] text-slate-600 tabular">
                      <span>
                        {shortDate(h.date)} · {workerName(h.workerId)}
                      </span>
                      <span>{h.hours} h</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
