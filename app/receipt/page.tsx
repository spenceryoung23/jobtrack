"use client";
import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/useAppData";
import { compressImage, shrinkDataUrl } from "@/lib/image";
import { isoDate } from "@/lib/format";
import { addReceipt, StoreError } from "@/lib/store";
import { scanReceipt, ScanError } from "@/lib/scan";
import { toast } from "@/lib/toast";
import type { ScanResult } from "@/lib/types";
import { TRUCK_CATEGORIES } from "@/lib/types";
import { ReceiptForm, type ReceiptInput } from "@/components/ReceiptForm";
import { OwnersOnly } from "@/components/AppShell";
import { Button, IconTile, Loading, PageTitle } from "@/components/ui";
import { CameraIcon, CheckCircleIcon, ChevronRightIcon, ImageIcon, KeyboardIcon, SparkleIcon } from "@/components/icons";

type Step = "pick" | "scanning" | "review";

export default function ReceiptPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AddReceipt />
    </Suspense>
  );
}

function AddReceipt() {
  const data = useAppData();
  const router = useRouter();
  const params = useSearchParams();
  const presetJob = params.get("job") ?? "";
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("pick");
  const [preview, setPreview] = useState<string | null>(null);
  const [initial, setInitial] = useState<Partial<ReceiptInput>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);

  if (!data) return <Loading />;
  if (data.role === "worker") return <OwnersOnly what="add receipts" />;
  // ?job=truck opens the form already set to the truck (jobId null); "" means not chosen yet.
  const jobId: string | null = presetJob === "truck" ? null : data.jobs.some((j) => j.id === presetJob) ? presetJob : "";

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setNotice(null);
    setStep("scanning");
    let forApi: string;
    try {
      forApi = await compressImage(file, 1600, 0.8);
    } catch {
      setStep("pick");
      setNotice("Couldn’t open that photo. Try another one, or take a new picture.");
      return;
    }
    setPreview(forApi);
    // Smaller copy for on-device storage so localStorage doesn't fill up.
    const stored = await shrinkDataUrl(forApi, 1000, 0.6).catch(() => forApi);

    let scan: ScanResult | null = null;
    try {
      scan = await scanReceipt(forApi);
    } catch (e) {
      const msg = e instanceof ScanError ? e.message : "Couldn’t read the receipt.";
      setNotice(`${msg} Please type it in below.`);
    }

    const cats = data!.settings.categories;
    // For the truck, gas stations go to Gas and everything else to Maintenance.
    const category = (s: ScanResult) =>
      jobId === null
        ? s.suggested_category === "Fuel & Travel" ? "Gas" : TRUCK_CATEGORIES[1]
        : cats.includes(s.suggested_category) ? s.suggested_category : "Other";
    setInitial(
      scan
        ? {
            vendor: scan.vendor,
            date: scan.date || isoDate(),
            total: Math.abs(scan.total),
            tax: Math.abs(scan.tax),
            kind: scan.is_return || scan.total < 0 ? "return" : "purchase",
            category: category(scan),
            lineItems: scan.line_items.map((it) => ({ ...it, amount: Math.abs(it.amount) })),
            jobId,
            image: stored,
          }
        : { date: isoDate(), jobId, image: stored },
    );
    setFormKey((k) => k + 1);
    setStep("review");
  }

  function save(input: ReceiptInput) {
    setSaving(true);
    try {
      addReceipt(input);
      toast(input.kind === "return" ? "Return saved" : "Receipt saved");
      router.push(input.jobId ? `/jobs/${input.jobId}` : "/truck");
    } catch (e) {
      setSaving(false);
      toast(e instanceof StoreError ? e.message : "Could not save receipt. Try again.", "error");
    }
  }

  function startOver() {
    setStep("pick");
    setPreview(null);
    setNotice(null);
    if (cameraRef.current) cameraRef.current.value = "";
    if (libraryRef.current) libraryRef.current.value = "";
  }

  return (
    <>
      <PageTitle sub={step === "review" ? "Review and save" : "Snap it and assign it to a job or the truck"}>Add Receipt</PageTitle>

      {/* Hidden file inputs: camera opens rear camera on phones; library opens photo picker. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="camera-input"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="library-input"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {step === "pick" && (
        <div className="flex flex-col gap-3">
          {notice && <p className="rounded-xl bg-amber-50 p-3 text-[15px] font-semibold text-amber-900 ring-1 ring-amber-200">{notice}</p>}
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-[152px] flex-col items-center justify-center gap-3 rounded-3xl bg-brand p-5 text-on-brand shadow-lg shadow-brand/20 transition active:scale-[.99] active:bg-brand-dark"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30">
              <CameraIcon size={34} />
            </span>
            <span className="text-xl font-bold">Take Photo</span>
            <span className="-mt-2 text-sm opacity-80">Opens your camera</span>
          </button>
          <button
            type="button"
            onClick={() => libraryRef.current?.click()}
            className="flex min-h-[80px] items-center gap-4 rounded-2xl bg-white p-4 text-left ring-1 ring-line transition active:scale-[.99] active:bg-slate-50"
          >
            <IconTile size="lg">
              <ImageIcon size={26} />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold">Upload Photo</span>
              <span className="block text-sm text-muted">Choose from your photo library</span>
            </span>
            <ChevronRightIcon className="text-slate-300" />
          </button>
          <button
            type="button"
            onClick={() => {
              setInitial({ date: isoDate(), jobId });
              setFormKey((k) => k + 1);
              setStep("review");
            }}
            className="flex min-h-[80px] items-center gap-4 rounded-2xl bg-white p-4 text-left ring-1 ring-line transition active:scale-[.99] active:bg-slate-50"
          >
            <IconTile size="lg" tone="slate">
              <KeyboardIcon size={26} />
            </IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold">Type it in</span>
              <span className="block text-sm text-muted">No photo? Enter the receipt by hand</span>
            </span>
            <ChevronRightIcon className="text-slate-300" />
          </button>
          <p className="mt-2 flex items-start gap-2 px-1 text-sm text-muted">
            <SparkleIcon size={18} className="mt-0.5 shrink-0 text-brand" />
            AI reads the store, date, total and items. You check them before saving.
          </p>
        </div>
      )}

      {step === "scanning" && (
        <div className="flex flex-col items-center gap-4 rounded-3xl bg-white p-6 text-center ring-1 ring-line" role="status">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Receipt" className="max-h-64 rounded-xl object-contain opacity-70" />
          )}
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-line border-t-brand" />
          <p className="text-xl font-bold">Reading receipt…</p>
          <p className="text-muted">This can take up to 30 seconds.</p>
        </div>
      )}

      {step === "review" && (
        <div className="flex flex-col gap-4">
          {notice ? (
            <p className="rounded-xl bg-amber-50 p-3 text-[15px] font-semibold text-amber-900 ring-1 ring-amber-200">{notice}</p>
          ) : (
            preview && (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-[15px] font-semibold text-emerald-900 ring-1 ring-emerald-200">
                <CheckCircleIcon size={20} className="shrink-0 text-profit" /> Check the details, pick the job or truck, then save.
              </p>
            )
          )}
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Receipt" className="mx-auto max-h-48 rounded-xl object-contain ring-1 ring-line" />
          )}
          <ReceiptForm key={formKey} data={data} initial={initial} onSave={save} saving={saving} />
          <Button variant="secondary" onClick={startOver}>
            Start over
          </Button>
        </div>
      )}
    </>
  );
}
