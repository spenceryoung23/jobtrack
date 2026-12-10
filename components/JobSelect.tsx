"use client";
import { useState } from "react";
import type { Job } from "@/lib/types";
import { addJob, StoreError } from "@/lib/store";
import { toast } from "@/lib/toast";
import { JobForm } from "./JobForm";
import { Field, inputClass, Sheet } from "./ui";

const NEW = "__new__";
/** Value used for "the truck" instead of a job id. */
export const TRUCK = "truck";

/** Job dropdown listing active jobs, plus a "+ New job" option that opens a quick form. */
export function JobSelect({
  jobs,
  value,
  onChange,
  label = "Job",
  allowCreate = true,
  allowTruck = false,
}: {
  jobs: Job[];
  value: string;
  onChange: (jobId: string) => void;
  label?: string;
  /** Workers can't create jobs. */
  allowCreate?: boolean;
  /** Adds a "Truck" choice for gas and maintenance receipts. */
  allowTruck?: boolean;
}) {
  const [creating, setCreating] = useState(false);
  // Show active jobs, but keep the current one visible even if it's marked done.
  const options = jobs.filter((j) => j.status === "active" || j.id === value);

  return (
    <>
      <Field label={label}>
        {(id) => (
          <select
            id={id}
            className={`${inputClass} ${value ? "" : "text-slate-500"}`}
            value={value}
            onChange={(e) => (e.target.value === NEW ? setCreating(true) : onChange(e.target.value))}
          >
            <option value="" disabled>
              {allowTruck ? "Choose a job or truck…" : "Choose a job…"}
            </option>
            {allowTruck && <option value={TRUCK}>Truck – gas & maintenance</option>}
            {options.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
                {j.customer ? ` – ${j.customer}` : ""}
                {j.status === "done" ? " (done)" : ""}
              </option>
            ))}
            {allowCreate && <option value={NEW}>+ New job</option>}
          </select>
        )}
      </Field>
      <Sheet open={creating} title="New job" onClose={() => setCreating(false)}>
        <JobForm
          saveLabel="Create job"
          onSave={(input) => {
            try {
              const job = addJob(input);
              onChange(job.id);
              setCreating(false);
              toast("Job created");
            } catch (e) {
              toast(e instanceof StoreError ? e.message : "Could not save job. Try again.", "error");
            }
          }}
        />
      </Sheet>
    </>
  );
}
