"use client";
import Link from "next/link";
import { useState } from "react";
import type { AppData, HourEntry } from "@/lib/types";
import { isoDate, money, round2 } from "@/lib/format";
import { JobSelect } from "./JobSelect";
import { Button, Card, ConfirmButton, Field, IconTile, inputClass } from "./ui";
import { UserIcon } from "./icons";

export type HoursInput = Omit<HourEntry, "id" | "createdAt">;

export function HoursForm({
  data,
  initial,
  onSave,
  onDelete,
  saveLabel = "Save hours",
}: {
  data: AppData;
  initial?: Partial<HoursInput>;
  onSave: (h: HoursInput) => void;
  onDelete?: () => void;
  saveLabel?: string;
}) {
  const isWorker = data.role === "worker";
  const workers = data.workers.filter((w) => !w.archived || w.id === initial?.workerId);
  const [workerId, setWorkerId] = useState(initial?.workerId ?? (isWorker ? (data.myWorkerId ?? "") : ""));
  const [jobId, setJobId] = useState(initial?.jobId ?? "");
  const [date, setDate] = useState(initial?.date ?? isoDate());
  const [hours, setHours] = useState(initial?.hours != null ? String(initial.hours) : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState("");

  if (isWorker && !data.myWorkerId) {
    return (
      <Card className="py-6 text-center">
        <p className="text-lg font-bold">Your login isn’t linked to a worker yet</p>
        <p className="mt-1 text-muted">Ask your boss to check your name under Settings → Team.</p>
      </Card>
    );
  }
  if (workers.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-3 py-6 text-center">
        <IconTile size="lg">
          <UserIcon />
        </IconTile>
        <p className="text-lg font-bold">Add a worker first</p>
        <p className="text-muted">Each worker has an hourly rate, so JobTrack can work out labor cost.</p>
        <Link href="/settings" className="mt-1 inline-flex min-h-[52px] items-center rounded-xl bg-brand px-5 font-semibold text-on-brand">
          Add workers in Settings
        </Link>
      </Card>
    );
  }

  const worker = data.workers.find((w) => w.id === workerId);
  // Editing keeps the rate that was used when the hours were logged, unless the worker changes.
  const rate = initial?.rate != null && workerId === initial.workerId ? initial.rate : (worker?.rate ?? 0);
  const h = Number(hours.replace(",", "."));
  const validHours = hours.trim() !== "" && Number.isFinite(h) && h > 0 && h <= 24;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!workerId) return setError("Pick a worker.");
    if (!jobId) return setError("Pick a job.");
    if (!validHours) return setError("Enter hours between 0 and 24.");
    if (!date) return setError("Pick a date.");
    onSave({ workerId, jobId, date, hours: round2(h), rate, note: note.trim() || undefined });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {isWorker ? (
        <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-3 ring-1 ring-line">
          <span className="text-sm font-semibold text-slate-700">Worker</span>
          <span className="font-semibold">{worker?.name}</span>
        </div>
      ) : (
      <Field label="Worker">
        {(id) => (
          <select
            id={id}
            className={`${inputClass} ${workerId ? "" : "text-slate-400"}`}
            value={workerId}
            onChange={(e) => setWorkerId(e.target.value)}
          >
            <option value="" disabled>
              Choose a worker…
            </option>
            {workers.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} – ${w.rate}/hr
              </option>
            ))}
          </select>
        )}
      </Field>
      )}
      <JobSelect jobs={data.jobs} value={jobId} onChange={setJobId} allowCreate={!isWorker} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          {(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Hours">
          {(id) => (
            <div className="relative">
              <input
                id={id}
                className={`${inputClass} pr-14 text-xl font-bold tabular`}
                inputMode="decimal"
                placeholder="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
              <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[15px] font-semibold text-muted">hrs</span>
            </div>
          )}
        </Field>
      </div>

      <div className="flex items-center justify-between rounded-2xl bg-brand px-4 py-3.5 text-on-brand" aria-live="polite">
        <span className="text-sm font-semibold opacity-80">Labor cost</span>
        {worker && validHours ? (
          <span data-testid="hours-cost" className="text-xl font-bold tabular">
            {round2(h)} hrs × ${rate} = {money(round2(h * rate), { cents: !Number.isInteger(h * rate) })}
          </span>
        ) : (
          <span className="text-[15px] opacity-80">Pick a worker and enter hours</span>
        )}
      </div>

      <Field label="Note (optional)">
        {(id) => <input id={id} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was done" />}
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit">{saveLabel}</Button>
      {onDelete && (
        <ConfirmButton onConfirm={onDelete} confirmLabel="Tap again to delete">
          Delete entry
        </ConfirmButton>
      )}
    </form>
  );
}
