"use client";
import { useSyncExternalStore } from "react";
import { getSession, getSnapshot, subscribe, subscribeSession } from "@/lib/store";
import type { Account, AppData } from "./types";

/** The signed-in account's data, or null during server render or when signed out. */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

/** The signed-in account; null when signed out; undefined during server render. */
export function useSession(): Account | null | undefined {
  return useSyncExternalStore(subscribeSession, getSession, () => undefined);
}
