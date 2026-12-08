"use client";
import { useState } from "react";
import type { Job, JobStatus } from "@/lib/types";
import { Button, Field, inputClass } from "./ui";

export type JobInput = Omit<Job, "id" | "createdAt">;

export function JobForm({
  initial,
  onSave,
  saveLabel = "Save job",
}: {
  initial?: Partial<JobInput>;
  onSave: (job: JobInput) => void;
  saveLabel?: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [customer, setCustomer] = useState(initial?.customer ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [price, setPrice] = useState(initial?.price != null ? String(initial.price) : "");
  const [status, setStatus] = useState<JobStatus>(initial?.status ?? "active");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const p = parseMoney(price);
    if (!name.trim()) return setError("Enter a job name.");
    if (p === null || p < 0) return setError("Enter the job price.");
    onSave({ name: name.trim(), customer: customer.trim(), address: address.trim(), price: p, status });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Job name">
        {(id) => (
          <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bathroom repipe" autoFocus />
        )}
      </Field>
      <Field label="Customer">
        {(id) => <input id={id} className={inputClass} value={customer} onChange={(e) => setCustomer(e.target.value)} autoComplete="off" />}
      </Field>
      <Field label="Address">
        {(id) => <input id={id} className={inputClass} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />}
      </Field>
      <Field label="Job price ($)">
        {(id) => (
          <input id={id} className={inputClass} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
        )}
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-slate-700">Status</span>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
          {(["active", "done"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
              className={`min-h-[48px] rounded-lg text-base font-semibold transition ${
                status === s ? "bg-white text-ink shadow-sm" : "text-muted"
              }`}
            >
              {s === "active" ? "Active" : "Done"}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit">{saveLabel}</Button>
    </form>
  );
}

export function parseMoney(s: string): number | null {
  const cleaned = s.replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
