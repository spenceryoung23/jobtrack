import type { ScanResult } from "./types";

/** Error whose message is safe to show the user. */
export class ScanError extends Error {}

/**
 * Reads a receipt photo (JPEG data URL) and returns the extracted fields.
 * The web app calls the server route, which holds the API key.
 */
export async function scanReceipt(image: string): Promise<ScanResult> {
  let res: Response;
  try {
    res = await fetch("/api/scan-receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image }),
    });
  } catch {
    throw new ScanError("No connection to the receipt reader.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ScanError(body.error ?? "Couldn’t read the receipt.");
  return normalizeScan(body);
}

/** Coerces whatever came back into a ScanResult with safe defaults. */
export function normalizeScan(raw: unknown): ScanResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => {
    const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[$,]/g, ""));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
  };
  const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : "";
  const items = Array.isArray(r.line_items) ? r.line_items : [];
  return {
    vendor: typeof r.vendor === "string" ? r.vendor.trim() : "",
    date,
    total: num(r.total),
    tax: num(r.tax),
    suggested_category: typeof r.suggested_category === "string" ? r.suggested_category : "Other",
    is_return: r.is_return === true,
    line_items: items
      .map((it) => {
        const o = (it ?? {}) as Record<string, unknown>;
        return { description: String(o.description ?? "").trim(), amount: num(o.amount) };
      })
      .filter((it) => it.description || it.amount),
  };
}
