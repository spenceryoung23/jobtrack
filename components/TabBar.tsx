"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppData } from "@/lib/useAppData";
import { BriefcaseIcon, ClockIcon, ReceiptIcon, SettingsIcon } from "./icons";

const tabs = [
  { href: "/", label: "Jobs", Icon: BriefcaseIcon, match: (p: string) => p === "/" || p.startsWith("/jobs") },
  { href: "/receipt", label: "Add Receipt", Icon: ReceiptIcon, match: (p: string) => p.startsWith("/receipt"), ownerOnly: true },
  { href: "/hours", label: "Log Hours", Icon: ClockIcon, match: (p: string) => p.startsWith("/hours") },
  { href: "/settings", label: "Settings", Icon: SettingsIcon, match: (p: string) => p.startsWith("/settings") },
];

export function TabBar() {
  const path = usePathname();
  const isWorker = useAppData()?.role === "worker";
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-lg">
        {tabs.filter((t) => !(isWorker && "ownerOnly" in t)).map(({ href, label, Icon, match }) => {
          const active = match(path);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${active ? "text-brand" : "text-slate-500"}`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-brand/10" : ""}`}>
                  <Icon size={22} strokeWidth={active ? 2.25 : 2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
