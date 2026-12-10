import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { NextResponse } from "next/server";
import { DEFAULT_CATEGORIES } from "@/lib/types";
import { RECEIPT_PROMPT } from "@/lib/receiptPrompt";

// Runs only on the server. ANTHROPIC_API_KEY is read from the environment
// (.env.local locally, Project Settings → Environment Variables on Vercel)
// and is never sent to the browser.
export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "claude-opus-5-5";
const MAX_IMAGE_BYTES = 4_000_000;

const ScanSchema = z.object({
  vendor: z.string(),
  date: z.string(),
  total: z.number(),
  tax: z.number(),
  suggested_category: z.string(),
  line_items: z.array(z.object({ description: z.string(), amount: z.number() })),
  is_return: z.boolean(),
});

const JSON_SCHEMA = {
  type: "object",
  properties: {
    vendor: { type: "string", description: "Store or company name. Empty string if unreadable." },
    date: { type: "string", description: "Purchase date as YYYY-MM-DD. Empty string if unreadable." },
    total: { type: "number", description: "Grand total paid, including tax. 0 if unreadable." },
    tax: { type: "number", description: "Sales tax amount. 0 if none or unreadable." },
    suggested_category: { type: "string", enum: DEFAULT_CATEGORIES },
    is_return: { type: "boolean", description: "True if this is a return or refund receipt." },
    line_items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          amount: { type: "number" },
        },
        required: ["description", "amount"],
        additionalProperties: false,
      },
    },
  },
  required: ["vendor", "date", "total", "tax", "suggested_category", "is_return", "line_items"],
  additionalProperties: false,
} as const;



type ImageMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Receipt scanning is not set up (ANTHROPIC_API_KEY is missing on the server)." },
      { status: 503 },
    );
  }

  let image: string;
  try {
    ({ image } = (await req.json()) as { image: string });
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(image ?? "");
  if (!match) {
    return NextResponse.json({ error: "Expected a JPEG, PNG, WebP or GIF data URL." }, { status: 400 });
  }
  const [, mediaType, data] = match;
  if (data.length * 0.75 > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "Image is too large." }, { status: 413 });
  }

  const client = new Anthropic();

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // If Claude declines for safety reasons, the API retries on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low", // simple extraction: keep it fast for someone waiting in a truck
        format: { type: "json_schema", schema: JSON_SCHEMA },
      },
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType as ImageMediaType, data } },
            { type: "text", text: RECEIPT_PROMPT },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json({ error: "Could not read this receipt." }, { status: 422 });
    }

    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = ScanSchema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      return NextResponse.json({ error: "Could not read this receipt." }, { status: 422 });
    }
    const result = parsed.data;
    if (!DEFAULT_CATEGORIES.includes(result.suggested_category)) result.suggested_category = "Other";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(result.date)) result.date = "";
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Scanner is busy. Try again in a minute." }, { status: 429 });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      console.error("scan-receipt: invalid ANTHROPIC_API_KEY");
      return NextResponse.json({ error: "Receipt scanning is misconfigured on the server." }, { status: 503 });
    }
    if (err instanceof Anthropic.APIError) {
      console.error("scan-receipt: API error", err.status, err.message);
      return NextResponse.json({ error: "Receipt scanner had a problem." }, { status: 502 });
    }
    console.error("scan-receipt:", err);
    return NextResponse.json({ error: "Could not read this receipt." }, { status: 500 });
  }
}
