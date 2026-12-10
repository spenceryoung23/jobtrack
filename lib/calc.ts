import type { AppData, HourEntry, Job, Receipt } from "./types";
import { isoDate, round2 } from "./format";

export interface JobMoney {
  price: number;
  materials: number;
  labor: number;
  spent: number;
  profit: number;
  /** Profit as % of price. null when price is 0. */
  margin: number | null;
  laborHours: number;
}

/** Returns count as money back, so they're negative. */
export function signedTotal(r: Receipt): number {
  return r.kind === "return" ? -r.total : r.total;
}

/** Receipts for a job, or for the truck when jobId is null. */
export function receiptsFor(data: AppData, jobId: string | null): Receipt[] {
  return data.receipts
    .filter((r) => r.jobId === jobId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function hoursFor(data: AppData, jobId: string): HourEntry[] {
  return data.hours
    .filter((h) => h.jobId === jobId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export function hourCost(h: HourEntry): number {
  return round2(h.hours * h.rate);
}

/** Profit = job price − receipts − labor (hours × worker rate). */
export function jobMoney(data: AppData, job: Job): JobMoney {
  const materials = round2(receiptsFor(data, job.id).reduce((s, r) => s + signedTotal(r), 0));
  const hrs = hoursFor(data, job.id);
  const labor = round2(hrs.reduce((s, h) => s + hourCost(h), 0));
  const laborHours = hrs.reduce((s, h) => s + h.hours, 0);
  const spent = round2(materials + labor);
  const profit = round2(job.price - spent);
  const margin = job.price > 0 ? (profit / job.price) * 100 : null;
  return { price: job.price, materials, labor, spent, profit, margin, laborHours };
}

/** Spending per category for a job. Labor is included as its own line. */
export function categoryBreakdown(data: AppData, jobId: string | null): { category: string; amount: number }[] {
  const totals = new Map<string, number>();
  for (const r of receiptsFor(data, jobId)) {
    const sign = r.kind === "return" ? -1 : 1;
    const parts = r.splits && r.splits.length ? r.splits : [{ category: r.category, amount: r.total }];
    for (const p of parts) totals.set(p.category, (totals.get(p.category) ?? 0) + sign * p.amount);
  }
  const labor = jobId ? hoursFor(data, jobId).reduce((s, h) => s + hourCost(h), 0) : 0;
  const rows = [...totals.entries()].map(([category, amount]) => ({ category, amount: round2(amount) }));
  if (labor > 0) rows.push({ category: "Labor", amount: round2(labor) });
  return rows.filter((r) => r.amount !== 0).sort((a, b) => b.amount - a.amount);
}

/** "52% margin", "−5% margin", or "No price set" when the job price is 0. */
export function marginText(m: number | null): string {
  if (m === null) return "No price set";
  return `${m >= 0 ? "" : "−"}${Math.abs(m).toFixed(0)}% margin`;
}

/** Truck spending (net of returns): all time, and in the current calendar month. */
export function truckMoney(data: AppData): { total: number; thisMonth: number; count: number } {
  const rs = receiptsFor(data, null);
  const month = isoDate().slice(0, 7);
  return {
    total: round2(rs.reduce((s, r) => s + signedTotal(r), 0)),
    thisMonth: round2(rs.filter((r) => r.date.startsWith(month)).reduce((s, r) => s + signedTotal(r), 0)),
    count: rs.length,
  };
}
