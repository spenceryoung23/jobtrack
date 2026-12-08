"use client";
import { useEffect, useState } from "react";
import { onToast, type ToastKind } from "@/lib/toast";
import { CheckCircleIcon } from "./icons";

export function Toaster() {
  const [msg, setMsg] = useState<{ text: string; kind: ToastKind } | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const off = onToast((text, kind) => {
      setMsg({ text, kind });
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), kind === "error" ? 6000 : 2600);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, []);
  if (!msg) return null;
  return (
    <div
      role={msg.kind === "error" ? "alert" : "status"}
      onClick={() => setMsg(null)}
      className={`${msg.kind === "error" ? "bg-loss" : "bg-ink"} fixed inset-x-4 top-[calc(72px+env(safe-area-inset-top))] z-[60] mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-center text-base font-semibold text-white shadow-lg`}
    >
      {msg.kind === "ok" && <CheckCircleIcon size={20} className="text-emerald-400" />}
      {msg.text}
    </div>
  );
}
