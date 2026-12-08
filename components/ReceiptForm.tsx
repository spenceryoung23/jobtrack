"use client";
import { useMemo, useState } from "react";
import type { AppData, CategorySplit, LineItem, Receipt } from "@/lib/types";
import { money, round2 } from "@/lib/format";
import { parseMoney } from "./JobForm";
import { JobSelect } from "./JobSelect";
import { Button, ConfirmButton, Field, inputClass } from "./ui";
import { XIcon } from "./icons";

export type ReceiptInput = Omit<Receipt, "id" | "createdAt">;

interface Line {
  description: string;
  amount: string;
  category: string;
}

export function ReceiptForm({
  data,
  initial,
  onSave,
  onDelete,
  saveLabel = "Save receipt",
  saving = false,
}: {
  data: AppData;
  initial: Partial<ReceiptInput>;
  onSave: (r: ReceiptInput) => void;
  onDelete?: () => void;
  saveLabel?: string;
  saving?: boolean;
}) {
  const categories = data.settings.categories;
  const fallbackCat = categories.includes("Other") ? "Other" : categories[0];
  const [vendor, setVendor] = useState(initial.vendor ?? "");
  const [date, setDate] = useState(initial.date ?? "");
  const [total, setTotal] = useState(initial.total ? initial.total.toFixed(2) : "");
  const [category, setCategory] = useState(
    initial.category && categories.includes(initial.category) ? initial.category : fallbackCat,
  );
  const [jobId, setJobId] = useState(initial.jobId ?? "");
  const [note, setNote] = useState(initial.note ?? "");
  const [split, setSplit] = useState(!!initial.splits?.length);
  const [lines, setLines] = useState<Line[]>(() => initLines(initial, category));
  const [error, setError] = useState("");

  const totalNum = parseMoney(total) ?? 0;
  const lineSum = round2(lines.reduce((s, l) => s + (parseMoney(l.amount) ?? 0), 0));
  const remainder = round2(totalNum - lineSum);

  const splits: CategorySplit[] = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) {
      const a = parseMoney(l.amount) ?? 0;
      if (a) m.set(l.category, (m.get(l.category) ?? 0) + a);
    }
    if (remainder) m.set(category, (m.get(category) ?? 0) + remainder);
    return [...m.entries()].map(([c, a]) => ({ category: c, amount: round2(a) })).filter((s) => s.amount !== 0);
  }, [lines, remainder, category]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = parseMoney(total);
    if (t === null || t <= 0) return setError("Enter the receipt total.");
    if (!jobId) return setError("Pick which job this receipt is for.");
    if (!date) return setError("Enter the receipt date.");
    const lineItems: LineItem[] = lines
      .filter((l) => l.description.trim() || parseMoney(l.amount))
      .map((l) => ({
        description: l.description.trim(),
        amount: parseMoney(l.amount) ?? 0,
        ...(split ? { category: l.category } : {}),
      }));
    onSave({
      vendor: vendor.trim() || "Unknown store",
      date,
      total: t,
      tax: initial.tax ?? 0,
      category,
      splits: split && splits.length > 1 ? splits : undefined,
      lineItems: lineItems.length ? lineItems : undefined,
      jobId,
      note: note.trim() || undefined,
      image: initial.image,
    });
  }

  const updateLine = (i: number, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <JobSelect jobs={data.jobs} value={jobId} onChange={setJobId} label="Job (required)" />
      <Field label="Store / vendor">
        {(id) => <input id={id} className={inputClass} value={vendor} onChange={(e) => setVendor(e.target.value)} autoComplete="off" />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          {(id) => <input id={id} type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Total ($)">
          {(id) => (
            <input
              id={id}
              className={`${inputClass} text-xl font-bold`}
              inputMode="decimal"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="0.00"
            />
          )}
        </Field>
      </div>
      <Field label={split ? "Main category (gets tax & leftovers)" : "Category"}>
        {(id) => (
          <select id={id} className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
      </Field>

      <label className="flex min-h-[52px] items-center gap-3 rounded-xl bg-white px-3.5 text-[17px] font-semibold ring-1 ring-line">
        <input
          type="checkbox"
          className="h-5 w-5 accent-[var(--color-brand)]"
          checked={split}
          onChange={(e) => {
            setSplit(e.target.checked);
            if (e.target.checked && lines.length === 0) setLines([{ description: "", amount: "", category }]);
          }}
        />
        Split across categories
      </label>

      {split && (
        <div className="flex flex-col gap-3 rounded-2xl bg-white p-3 ring-1 ring-line">
          {lines.map((l, i) => (
            <div key={i} className="flex flex-col gap-2 border-b border-line pb-3 last:border-0">
              <input
                aria-label={`Item ${i + 1} description`}
                className={inputClass}
                value={l.description}
                onChange={(e) => updateLine(i, { description: e.target.value })}
                placeholder="Item"
              />
              <div className="flex gap-2">
                <input
                  aria-label={`Item ${i + 1} amount`}
                  className={`${inputClass} w-28! flex-none text-right`}
                  inputMode="decimal"
                  value={l.amount}
                  onChange={(e) => updateLine(i, { amount: e.target.value })}
                  placeholder="0.00"
                />
                <select
                  aria-label={`Item ${i + 1} category`}
                  className={`${inputClass} w-auto! min-w-0 flex-1`}
                  value={l.category}
                  onChange={(e) => updateLine(i, { category: e.target.value })}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                  className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-xl text-slate-500 ring-1 ring-line active:bg-slate-100"
                >
                  <XIcon size={20} />
                </button>
              </div>
            </div>
          ))}
          <Button variant="ghost" onClick={() => setLines((ls) => [...ls, { description: "", amount: "", category }])}>
            + Add line
          </Button>
          <div className="rounded-xl bg-canvas p-3 text-[15px] tabular">
            {remainder !== 0 && (
              <div className={remainder < 0 ? "font-semibold text-loss" : "text-muted"}>
                {remainder > 0
                  ? `Tax & other ${money(remainder)} → ${category}`
                  : `Lines are ${money(-remainder)} over the total`}
              </div>
            )}
            {splits.map((s) => (
              <div key={s.category} className="flex justify-between font-semibold">
                <span>{s.category}</span>
                <span>{money(s.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Field label="Note (optional)">
        {(id) => (
          <textarea id={id} rows={2} className={`${inputClass} py-3`} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit" disabled={saving}>
        {saving ? "Saving…" : saveLabel}
      </Button>
      {onDelete && (
        <ConfirmButton onConfirm={onDelete} confirmLabel="Tap again to delete">
          Delete receipt
        </ConfirmButton>
      )}
    </form>
  );
}

function initLines(initial: Partial<ReceiptInput>, mainCat: string): Line[] {
  return (initial.lineItems ?? []).map((it) => ({
    description: it.description,
    amount: it.amount.toFixed(2),
    category: it.category ?? mainCat,
  }));
}
