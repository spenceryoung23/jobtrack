"use client";
import Link from "next/link";
import { useAppData, useSession } from "@/lib/useAppData";
import { Logo } from "./Logo";

export function Header() {
  const data = useAppData();
  const account = useSession();
  const initials = (account?.name || "?")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <header className="sticky top-0 z-30 bg-canvas/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-lg items-center justify-between gap-3 px-4">
        <Link href="/" className="flex h-12 min-w-0 items-center gap-2.5">
          <Logo src={data?.settings.logoUrl} />
          <span className="min-w-0">
            <span className="block truncate text-[17px] leading-tight font-bold">{data?.settings.companyName ?? "JobTrack"}</span>
            <span className="block text-xs font-semibold tracking-wide text-muted">JobTrack</span>
          </span>
        </Link>
        <Link
          href="/settings"
          aria-label="Account and settings"
          className="flex h-12 w-12 items-center justify-center rounded-full"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-bold text-brand ring-1 ring-line">{initials}</span>
        </Link>
      </div>
    </header>
  );
}
