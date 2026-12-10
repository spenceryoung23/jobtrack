/**
 * JobTrack on-device store (demo mode).
 *
 * Used when no Supabase keys are configured, and by the hosted single-file demo.
 * Accounts and data live in the browser's localStorage. lib/store.supabase.ts
 * exports the same functions backed by the real database.
 */
import type { Account, AppData, HourEntry, Job, Receipt, Settings, Worker } from "./types";
import { DEFAULT_APPEARANCE, DEFAULT_CATEGORIES } from "./types";
import { buildEmpty, buildSeed } from "./seed";
import { round2, uid } from "./format";

const ACCOUNTS_KEY = "jobtrack:accounts:v1";
const SESSION_KEY = "jobtrack:session:v1";
const DEMO_ID = "demo";

const DEMO_CREDS = { email: "owner@riveraplumbing.com", password: "demo1234" };
export const DEMO_LOGIN: { email: string; password: string } | null = DEMO_CREDS;

/** What this backend supports; the UI hides the rest. */
export const features = { demoLogin: true, loginLink: false, team: false };

import { StoreError } from "./errors";
export { StoreError };

// ---------- low-level storage ----------
// localStorage, with an in-memory fallback when the browser blocks it
// (private mode, sandboxed previews) so the app keeps working for the visit.

const memory = new Map<string, string>();

function readKey(key: string): string | null {
  try {
    const v = window.localStorage.getItem(key);
    if (v !== null) return v;
  } catch {
    /* blocked */
  }
  return memory.get(key) ?? null;
}

function writeKey(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch (e) {
    const quota = e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22);
    if (quota) {
      throw new StoreError("Phone storage for this demo is full. Delete some old receipts (or reset demo data) and try again.");
    }
    memory.set(key, value);
  }
}

function removeKey(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* blocked */
  }
  memory.delete(key);
}

// ---------- accounts & session ----------
// Demo-only sign-in: accounts live on this device. A real deployment would
// replace this section with an auth provider (e.g. NextAuth, Clerk, Supabase Auth).

async function hashPassword(email: string, password: string): Promise<string> {
  const text = `jobtrack:${email.trim().toLowerCase()}:${password}`;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    let h = 0;
    for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
    return "weak-" + (h >>> 0).toString(16);
  }
}

function readAccounts(): Account[] {
  try {
    const raw = readKey(ACCOUNTS_KEY);
    const list = raw ? (JSON.parse(raw) as Account[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function ensureDemoAccount(): Promise<Account> {
  const list = readAccounts();
  const found = list.find((a) => a.id === DEMO_ID);
  if (found) return found;
  const demo: Account = {
    id: DEMO_ID,
    name: "Carlos Rivera",
    email: DEMO_CREDS.email,
    companyName: "Rivera Plumbing",
    passwordHash: await hashPassword(DEMO_CREDS.email, DEMO_CREDS.password),
    createdAt: new Date().toISOString(),
  };
  writeKey(ACCOUNTS_KEY, JSON.stringify([demo, ...list]));
  return demo;
}

let session: Account | null | undefined; // undefined = not read yet
const sessionListeners = new Set<() => void>();

function setSession(a: Account | null) {
  session = a;
  cache = null;
  if (a) writeKey(SESSION_KEY, a.id);
  else removeKey(SESSION_KEY);
  sessionListeners.forEach((l) => l());
  listeners.forEach((l) => l());
}

export function getSession(): Account | null | undefined {
  if (session === undefined) {
    const id = readKey(SESSION_KEY);
    session = (id && readAccounts().find((a) => a.id === id)) || null;
  }
  return session;
}

export function subscribeSession(l: () => void): () => void {
  sessionListeners.add(l);
  return () => {
    sessionListeners.delete(l);
  };
}

export async function signIn(email: string, password: string): Promise<void> {
  await ensureDemoAccount();
  const e = email.trim().toLowerCase();
  const acct = readAccounts().find((a) => a.email.toLowerCase() === e);
  if (!acct || acct.passwordHash !== (await hashPassword(e, password))) {
    throw new StoreError("That email and password don’t match an account on this device.");
  }
  setSession(acct);
}

export async function signInDemo(): Promise<void> {
  const demo = await ensureDemoAccount();
  setSession(demo);
}

const notInDemo = async (): Promise<never> => {
  throw new StoreError("This needs the online version of JobTrack.");
};
export const sendLoginLink = (_email: string): Promise<void> => notInDemo();
export const sendPasswordReset = (_email: string): Promise<void> => notInDemo();
export const updatePassword = (_password: string): Promise<void> => notInDemo();
export const inviteWorker = (_input: { name: string; email: string; rate: number }): Promise<{ emailSent: boolean; note?: string }> => notInDemo();
export const resendInvite = (_email: string): Promise<{ emailSent: boolean; note?: string }> => notInDemo();
export const cancelInvite = (_id: string): Promise<void> => notInDemo();
export const removeMember = (_userId: string): Promise<void> => notInDemo();

export async function signUp(input: { name: string; companyName: string; email: string; password: string }): Promise<{ needsConfirm: boolean }> {
  await ensureDemoAccount();
  const email = input.email.trim().toLowerCase();
  const list = readAccounts();
  if (list.some((a) => a.email.toLowerCase() === email)) {
    throw new StoreError("An account with that email already exists. Log in instead.");
  }
  const acct: Account = {
    id: uid(),
    name: input.name.trim(),
    email,
    companyName: input.companyName.trim(),
    passwordHash: await hashPassword(email, input.password),
    createdAt: new Date().toISOString(),
  };
  writeKey(ACCOUNTS_KEY, JSON.stringify([...list, acct]));
  writeKey(dataKey(acct.id), JSON.stringify(buildEmpty(acct.companyName)));
  setSession(acct);
  return { needsConfirm: false };
}

export async function signOut() {
  setSession(null);
}

// ---------- app data (per account) ----------

let cache: AppData | null = null;
const listeners = new Set<() => void>();

/** The demo account keeps the original storage key so earlier demo data carries over. */
function dataKey(accountId: string) {
  return accountId === DEMO_ID ? "jobtrack:data:v1" : `jobtrack:data:v1:${accountId}`;
}

function withDefaults(d: AppData): AppData {
  const base: Settings = { companyName: "My Plumbing Co.", categories: [...DEFAULT_CATEGORIES], ...DEFAULT_APPEARANCE };
  return { ...d, role: "owner", settings: { ...base, ...d.settings } };
}

function load(): AppData | null {
  const acct = getSession();
  if (!acct) return null;
  if (cache) return cache;
  try {
    const raw = readKey(dataKey(acct.id));
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.jobs)) {
        cache = withDefaults(parsed);
        return cache;
      }
    }
  } catch {
    // corrupt data: fall through
  }
  cache = withDefaults(acct.id === DEMO_ID ? buildSeed() : buildEmpty(acct.companyName));
  try {
    writeKey(dataKey(acct.id), JSON.stringify(cache));
  } catch {
    /* keep in memory */
  }
  return cache;
}

function commit(mutator: (draft: AppData) => AppData) {
  const acct = getSession();
  const current = load();
  if (!acct || !current) throw new StoreError("Please log in again.");
  const next = mutator(current);
  writeKey(dataKey(acct.id), JSON.stringify(next)); // throws before cache is updated
  cache = next;
  listeners.forEach((l) => l());
}

// ---------- subscription (used by the useAppData hook) ----------

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith("jobtrack:")) {
      cache = null;
      session = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getSnapshot(): AppData | null {
  return load();
}

// ---------- jobs ----------

export function addJob(input: Omit<Job, "id" | "createdAt">): Job {
  const job: Job = { ...input, price: round2(input.price), id: uid(), createdAt: new Date().toISOString() };
  commit((d) => ({ ...d, jobs: [job, ...d.jobs] }));
  return job;
}

export function updateJob(id: string, patch: Partial<Omit<Job, "id">>) {
  commit((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));
}

export function deleteJob(id: string) {
  commit((d) => ({
    ...d,
    jobs: d.jobs.filter((j) => j.id !== id),
    receipts: d.receipts.filter((r) => r.jobId !== id),
    hours: d.hours.filter((h) => h.jobId !== id),
  }));
}

// ---------- receipts ----------

export function addReceipt(input: Omit<Receipt, "id" | "createdAt">): Receipt {
  const r: Receipt = { ...input, id: uid(), createdAt: new Date().toISOString() };
  commit((d) => ({ ...d, receipts: [r, ...d.receipts] }));
  return r;
}

export function updateReceipt(id: string, patch: Partial<Omit<Receipt, "id">>) {
  commit((d) => ({ ...d, receipts: d.receipts.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
}

export function deleteReceipt(id: string) {
  commit((d) => ({ ...d, receipts: d.receipts.filter((r) => r.id !== id) }));
}

// ---------- hours ----------

export function addHours(input: Omit<HourEntry, "id" | "createdAt">): HourEntry {
  const h: HourEntry = { ...input, id: uid(), createdAt: new Date().toISOString() };
  commit((d) => ({ ...d, hours: [h, ...d.hours] }));
  return h;
}

export function updateHours(id: string, patch: Partial<Omit<HourEntry, "id">>) {
  commit((d) => ({ ...d, hours: d.hours.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
}

export function deleteHours(id: string) {
  commit((d) => ({ ...d, hours: d.hours.filter((h) => h.id !== id) }));
}

// ---------- workers ----------

export function addWorker(name: string, rate: number): Worker {
  const w: Worker = { id: uid(), name, rate: round2(rate) };
  commit((d) => ({ ...d, workers: [...d.workers, w] }));
  return w;
}

export function updateWorker(id: string, patch: Partial<Omit<Worker, "id">>) {
  commit((d) => ({ ...d, workers: d.workers.map((w) => (w.id === id ? { ...w, ...patch } : w)) }));
}

/** Workers with logged hours are archived (hidden) so history keeps their name; others are deleted. */
export function removeWorker(id: string) {
  commit((d) => {
    const used = d.hours.some((h) => h.workerId === id);
    return {
      ...d,
      workers: used
        ? d.workers.map((w) => (w.id === id ? { ...w, archived: true } : w))
        : d.workers.filter((w) => w.id !== id),
    };
  });
}

// ---------- settings ----------

export function updateSettings(patch: Partial<Settings>) {
  commit((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
}

/** Saves a company logo (resized PNG, kept small for on-device storage). */
export async function setLogo(file: File): Promise<void> {
  const { resizeToPng } = await import("./image");
  let url: string;
  try {
    url = await resizeToPng(file, 256);
  } catch {
    throw new StoreError("That file couldn’t be opened as a picture. Try a PNG or JPG.");
  }
  updateSettings({ logoUrl: url });
}

export async function removeLogo(): Promise<void> {
  updateSettings({ logoUrl: null });
}

export function addCategory(name: string) {
  commit((d) =>
    d.settings.categories.includes(name)
      ? d
      : { ...d, settings: { ...d.settings, categories: [...d.settings.categories, name] } },
  );
}

/** Renames a category everywhere, including on existing receipts. */
export function renameCategory(from: string, to: string) {
  commit((d) => ({
    ...d,
    settings: {
      ...d.settings,
      categories: d.settings.categories
        .map((c) => (c === from ? to : c))
        .filter((c, i, arr) => arr.indexOf(c) === i),
    },
    receipts: d.receipts.map((r) => r.jobId === null ? r : ({
      ...r,
      category: r.category === from ? to : r.category,
      splits: r.splits?.map((s) => (s.category === from ? { ...s, category: to } : s)),
      lineItems: r.lineItems?.map((l) => (l.category === from ? { ...l, category: to } : l)),
    })),
  }));
}

/** Replaces this account's jobs, workers, receipts and hours with the sample data. Keeps the look and company name. */
export function resetDemoData() {
  const acct = getSession();
  commit((d) => {
    const seed = buildSeed();
    const keepName = acct && acct.id !== DEMO_ID;
    return {
      ...seed,
      settings: {
        ...seed.settings,
        companyName: keepName ? d.settings.companyName : seed.settings.companyName,
        brandColor: d.settings.brandColor,
        accentColor: d.settings.accentColor,
        font: d.settings.font,
      },
    };
  });
}
