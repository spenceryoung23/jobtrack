// Hosted-demo replacement for lib/scan.ts. Instead of the server route, it asks
// Claude through the artifact viewer's `sample` capability, on the viewer's own
// Claude account. No API key is involved.
import { normalizeScan, ScanError } from "../lib/scan";
import { dataUrlToBlob } from "../lib/image";
import { RECEIPT_PROMPT } from "../lib/receiptPrompt";
import type { ScanResult } from "../lib/types";

export { ScanError };

interface Sampler {
  json(input: string, opts?: { images?: Blob; modelTier?: string }): Promise<unknown>;
}
interface ClaudeRuntime {
  use(name: string): Promise<unknown>;
}

let samplerPromise: Promise<Sampler | null> | null = null;
function getSampler(): Promise<Sampler | null> {
  const claude = (window as unknown as { claude?: ClaudeRuntime }).claude;
  samplerPromise ??= claude ? (claude.use("sample") as Promise<Sampler | null>).catch(() => null) : Promise.resolve(null);
  return samplerPromise;
}

const FORMAT = `
Answer with only a JSON object in exactly this shape, no other text:
{"vendor": string, "date": "YYYY-MM-DD" or "", "total": number, "tax": number,
 "suggested_category": one of "Materials & Parts" | "Fixtures" | "Tools" | "Equipment Rental" | "Fuel & Travel" | "Permits & Fees" | "Subcontractor" | "Dump/Disposal" | "Other",
 "is_return": boolean,
 "line_items": [{"description": string, "amount": number}]}
If the image is not a receipt, return empty strings, 0 and an empty list.`;

const MESSAGES: Record<string, string> = {
  not_granted: "Receipt reading needs your OK to use Claude.",
  rate_limited: "The receipt reader is busy. Wait a minute and try again.",
  image_rejected: "That photo couldn’t be read. Try a JPEG or PNG.",
  images_unavailable: "AI receipt reading isn’t available in this view.",
  sampling_disabled: "AI receipt reading is turned off for this account.",
  session_expired: "Your Claude session expired. Reload the page and try again.",
  refused: "Claude couldn’t read this receipt.",
};

export async function scanReceipt(image: string): Promise<ScanResult> {
  const sample = await getSampler();
  if (!sample) throw new ScanError("AI receipt reading isn’t available in this view.");
  try {
    const raw = await sample.json(RECEIPT_PROMPT + "\n" + FORMAT, { images: dataUrlToBlob(image) });
    return normalizeScan(raw);
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    throw new ScanError(MESSAGES[code] ?? "Couldn’t read the receipt.");
  }
}
