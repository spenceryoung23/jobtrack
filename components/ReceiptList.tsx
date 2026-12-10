"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { money, shortDate } from "@/lib/format";
import { deleteReceipt, StoreError, updateReceipt } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { AppData, Receipt } from "@/lib/types";
import { ReceiptForm } from "./ReceiptForm";
import { Card, IconTile, Sheet } from "./ui";
import { ReceiptIcon } from "./icons";

/** Receipt rows with tap-to-edit. Used on a job and on the truck page. */
export function ReceiptList({
  data,
  receipts,
  here,
  empty = "No receipts yet.",
}: {
  data: AppData;
  receipts: Receipt[];
  /** The job these receipts belong to, or null for the truck. Moving a receipt elsewhere follows it. */
  here: string | null;
  empty?: string;
}) {
  const router = useRouter();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  return (
    <>
      {receipts.length === 0 ? (
        <Card className="text-muted">{empty}</Card>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
          {receipts.map((r) => {
            const isReturn = r.kind === "return";
            return (
              <li key={r.id}>
                <button type="button" onClick={() => setReceipt(r)} className="flex min-h-[72px] w-full items-center gap-3 p-3 text-left active:bg-slate-50">
                  {r.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.image} alt="" className="h-14 w-12 flex-none rounded-lg object-cover ring-1 ring-line" />
                  ) : (
                    <IconTile tone="slate">
                      <ReceiptIcon size={20} />
                    </IconTile>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[16px] font-semibold">{r.vendor}</span>
                      {isReturn && (
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-profit ring-1 ring-emerald-200">
                          Return
                        </span>
                      )}
                    </div>
                    <div className="truncate text-sm text-muted">
                      {shortDate(r.date)} · {r.splits?.length ? `Split (${r.splits.length})` : r.category}
                    </div>
                  </div>
                  <div className={`text-[16px] font-bold tabular ${isReturn ? "text-profit" : ""}`}>
                    {isReturn ? "−" : ""}
                    {money(r.total)}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={!!receipt} title="Edit receipt" onClose={() => setReceipt(null)}>
        {receipt && (
          <>
            {receipt.image && (
              <button type="button" onClick={() => setPhoto(receipt.image!)} className="mb-4 block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={receipt.image} alt="Receipt photo" className="mx-auto max-h-56 rounded-xl object-contain ring-1 ring-line" />
                <span className="mt-1 block text-sm text-muted">Tap to enlarge</span>
              </button>
            )}
            <ReceiptForm
              key={receipt.id}
              data={data}
              initial={receipt}
              onSave={(input) => {
                try {
                  updateReceipt(receipt.id, input);
                } catch (e) {
                  toast(e instanceof StoreError ? e.message : "Could not save. Try again.", "error");
                  return;
                }
                setReceipt(null);
                toast("Receipt saved");
                if (input.jobId !== here) router.push(input.jobId ? `/jobs/${input.jobId}` : "/truck");
              }}
              onDelete={() => {
                deleteReceipt(receipt.id);
                setReceipt(null);
                toast("Receipt deleted");
              }}
            />
          </>
        )}
      </Sheet>

      {photo && (
        <button type="button" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-2" onClick={() => setPhoto(null)} aria-label="Close photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Receipt photo" className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </>
  );
}
