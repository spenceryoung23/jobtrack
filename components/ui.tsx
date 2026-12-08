"use client";
import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { money } from "@/lib/format";
import { XIcon } from "./icons";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "accent";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand shadow-sm shadow-brand/20 active:bg-brand-dark",
  accent: "bg-accent text-on-accent shadow-sm active:brightness-95",
  secondary: "bg-white text-ink ring-1 ring-line active:bg-slate-50",
  danger: "bg-white text-loss ring-1 ring-red-200 active:bg-red-50",
  ghost: "bg-transparent text-brand active:bg-brand/10",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-4 text-[17px] font-semibold transition active:scale-[.98] disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  );
}

/** Destructive button that asks for a second tap instead of a browser confirm() dialog. */
export function ConfirmButton({
  children,
  confirmLabel = "Tap again to confirm",
  onConfirm,
  className = "",
}: {
  children: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      variant="danger"
      className={`${armed ? "bg-loss! text-white! ring-loss!" : ""} ${className}`}
      aria-live="polite"
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: (id: string) => ReactNode;
  hint?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-slate-700">
        {label}
      </label>
      {children(id)}
      {hint && <div className="text-sm text-muted">{hint}</div>}
    </div>
  );
}

export const inputClass =
  "min-h-[52px] w-full rounded-xl bg-white px-3.5 text-ink ring-1 ring-line outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-brand";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] ring-1 ring-line ${className}`}>{children}</div>;
}

export function ProfitText({ value, className = "" }: { value: number; className?: string }) {
  return <span className={`${value >= 0 ? "text-profit" : "text-loss"} ${className}`}>{money(value)}</span>;
}

export function MarginPill({ positive, children }: { positive: boolean; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold tabular ${
        positive ? "bg-emerald-50 text-profit" : "bg-red-50 text-loss"
      }`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: "active" | "done" }) {
  return status === "active" ? (
    <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold tracking-wide text-brand uppercase">Active</span>
  ) : (
    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold tracking-wide text-slate-600 uppercase">Done</span>
  );
}

/** Rounded square with a tinted background, holding an icon. */
export function IconTile({ children, tone = "brand", size = "md" }: { children: ReactNode; tone?: "brand" | "accent" | "slate"; size?: "md" | "lg" }) {
  const tones = { brand: "bg-brand/10 text-brand", accent: "bg-accent/20 text-ink", slate: "bg-slate-100 text-slate-600" };
  const sizes = { md: "h-11 w-11 rounded-xl", lg: "h-14 w-14 rounded-2xl" };
  return <span className={`flex shrink-0 items-center justify-center ${tones[tone]} ${sizes[size]}`}>{children}</span>;
}

/** Bottom sheet modal. */
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  // Portal to <body> so a sheet opened from inside a form isn't nested in it, and stop
  // React events (which bubble through portals) from reaching the parent form.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40"
      onClick={onClose}
      onSubmit={(e) => e.stopPropagation()}
      onChange={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-canvas pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-canvas/95 px-4 pt-3 pb-2 backdrop-blur">
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-12 w-12 items-center justify-center rounded-full text-slate-500 active:bg-slate-200"
          >
            <XIcon />
          </button>
        </div>
        <div className="px-4 pb-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Loading() {
  return (
    <div className="flex justify-center p-10" role="status" aria-label="Loading">
      <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-brand" />
    </div>
  );
}

export function PageTitle({ children, right, sub }: { children: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[26px] leading-tight font-bold tracking-tight">{children}</h1>
        {sub && <p className="mt-0.5 text-[15px] text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between px-1">
      <h2 className="text-xs font-bold tracking-wider text-muted uppercase">{children}</h2>
      {right && <span className="text-sm font-semibold text-muted">{right}</span>}
    </div>
  );
}
