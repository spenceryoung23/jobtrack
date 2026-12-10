/**
 * JobTrack online store, backed by Supabase (database, logins, photo storage).
 *
 * Exposes the same functions as lib/store.local.ts. Reads load the whole
 * company once after sign-in (it is small) and keep it in memory, so screens
 * stay instant. Writes update that copy right away, then save to Supabase in
 * the background; if a save fails, the user sees a red message and the data
 * reloads from the server so nothing on screen is wrong.
 *
 * Who can see what is enforced by row-level security in the database
 * (see supabase/migrations), not by this file.
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Account, AppData, HourEntry, Job, Receipt, Settings, TeamInvite, TeamMember, Worker } from "./types";
import { DEFAULT_APPEARANCE, DEFAULT_CATEGORIES } from "./types";
import { buildSeed } from "./seed";
import { round2 } from "./format";
import { dataUrlToBlob } from "./image";
import { toast } from "./toast";
import { StoreError } from "./errors";

export { StoreError };

export const DEMO_LOGIN: { email: string; password: string } | null = null;
export const features = { demoLogin: false, loginLink: true, team: true };

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const PHOTOS = "receipts";

let client: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!client) {
    client = createClient(URL, KEY, {
      auth: {
        // Login links are opened on whatever phone gets the email, so use the
        // implicit flow (no code verifier tied to the device that asked).
        flowType: "implicit",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

// ---------- state ----------

let session: Account | null | undefined = undefined; // undefined = still checking
let data: AppData | null = null;
let currentUser: User | null = null;
let companyId = "";
let started = false;
let loadSeq = 0;
const sessionListeners = new Set<() => void>();
const listeners = new Set<() => void>();

function emitSession() {
  sessionListeners.forEach((l) => l());
}
function emitData() {
  listeners.forEach((l) => l());
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  sb().auth.onAuthStateChange((_event, s) => {
    // Don't call Supabase inside this callback (it can deadlock); defer.
    setTimeout(() => void handleUser(s?.user ?? null), 0);
  });
}

async function handleUser(user: User | null) {
  if (!user) {
    currentUser = null;
    companyId = "";
    session = null;
    data = null;
    emitSession();
    emitData();
    return;
  }
  // Token refreshes re-send the same user; keep what is loaded.
  if (currentUser?.id === user.id && (data || session?.orphan)) {
    currentUser = user;
    return;
  }
  currentUser = user;
  await loadAll(user);
}

export function getSession(): Account | null | undefined {
  start();
  return session;
}

export function subscribeSession(l: () => void): () => void {
  start();
  sessionListeners.add(l);
  return () => {
    sessionListeners.delete(l);
  };
}

export function subscribe(l: () => void): () => void {
  start();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function getSnapshot(): AppData | null {
  start();
  return data;
}

// ---------- loading ----------

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v == null ? "" : String(v));

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data: d, error } = await p;
  if (error) throw error;
  return d;
}

const none = Promise.resolve({ data: [] as Row[], error: null });

async function loadAll(user: User, quiet = false) {
  const seq = ++loadSeq;
  if (!quiet) {
    session = undefined; // first load: show the loading spinner
    emitSession();
  }
  const c = sb();
  try {
    const member = await must(c.from("members").select("*").eq("user_id", user.id).maybeSingle());
    if (seq !== loadSeq) return;
    if (!member) {
      companyId = "";
      data = null;
      session = {
        id: user.id,
        name: str(user.user_metadata?.name) || str(user.email),
        email: str(user.email),
        companyName: "",
        orphan: true,
      };
      emitSession();
      emitData();
      return;
    }
    const m = member as Row;
    companyId = str(m.company_id);
    const owner = m.role === "owner";
    const company = (await must(c.from("companies").select("*").eq("id", companyId).single())) as Row;
    const [jobs, prices, workers, receipts, hours, members, invites] = await Promise.all([
      must(c.from("jobs").select("*").eq("company_id", companyId).order("created_at", { ascending: false })),
      owner ? must(c.from("job_prices").select("*").eq("company_id", companyId)) : none.then((r) => r.data),
      must(c.from("workers").select("*").eq("company_id", companyId).order("created_at")),
      owner ? must(c.from("receipts").select("*").eq("company_id", companyId)) : none.then((r) => r.data),
      must(c.from("hours").select("*").eq("company_id", companyId)),
      owner ? must(c.from("members").select("*").eq("company_id", companyId)) : none.then((r) => r.data),
      owner ? must(c.from("invites").select("*").eq("company_id", companyId)) : none.then((r) => r.data),
    ]);

    // Short-lived links for receipt photos (the bucket is private).
    const paths = (receipts as Row[]).map((r) => r.image_path).filter(Boolean) as string[];
    const urlFor = new Map<string, string>();
    if (paths.length) {
      const { data: signed } = await c.storage.from(PHOTOS).createSignedUrls(paths, 60 * 60 * 6);
      signed?.forEach((s) => s.path && s.signedUrl && urlFor.set(s.path, s.signedUrl));
    }
    if (seq !== loadSeq) return;

    const priceOf = new Map((prices as Row[]).map((p) => [str(p.job_id), num(p.price)]));
    const settings: Settings = {
      companyName: str(company.name),
      categories: (company.categories as string[]) ?? [...DEFAULT_CATEGORIES],
      brandColor: str(company.brand_color) || DEFAULT_APPEARANCE.brandColor,
      accentColor: str(company.accent_color) || DEFAULT_APPEARANCE.accentColor,
      font: str(company.font) || DEFAULT_APPEARANCE.font,
      logoUrl: company.logo_path ? logoPublicUrl(str(company.logo_path)) : null,
    };
    const workerRows = workers as Row[];
    data = {
      version: 1,
      role: owner ? "owner" : "worker",
      myWorkerId: owner ? null : str(workerRows.find((w) => w.user_id === user.id)?.id) || null,
      settings,
      jobs: (jobs as Row[]).map(toJob(priceOf)),
      workers: workerRows.map(toWorker),
      receipts: (receipts as Row[]).map((r) => toReceipt(r, urlFor)),
      hours: (hours as Row[]).map(toHours),
      team: owner
        ? {
            members: (members as Row[]).map(toMember),
            invites: (invites as Row[]).map(toInvite),
          }
        : undefined,
    };
    session = {
      id: user.id,
      name: str(m.name) || str(user.email),
      email: str(m.email) || str(user.email),
      companyName: settings.companyName,
      role: owner ? "owner" : "worker",
    };
  } catch (e) {
    if (seq !== loadSeq) return;
    data = null;
    session = { id: user.id, name: str(user.email), email: str(user.email), companyName: "", orphan: true };
    toast(friendly(e, "Couldn’t load your company. Check your connection and reload."), "error");
  }
  emitSession();
  emitData();
}

/** Refresh from the server in the background, keeping the current screen. */
function reload() {
  if (currentUser) void loadAll(currentUser, true);
}

const toJob = (priceOf: Map<string, number>) => (r: Row): Job => ({
  id: str(r.id),
  name: str(r.name),
  customer: str(r.customer),
  address: str(r.address),
  price: priceOf.get(str(r.id)) ?? 0,
  status: r.status === "done" ? "done" : "active",
  createdAt: str(r.created_at),
});
const toWorker = (r: Row): Worker => ({
  id: str(r.id),
  name: str(r.name),
  rate: num(r.rate),
  archived: Boolean(r.archived),
  userId: (r.user_id as string) ?? null,
});
const toReceipt = (r: Row, urlFor: Map<string, string>): Receipt => ({
  id: str(r.id),
  jobId: (r.job_id as string) ?? null,
  kind: r.kind === "return" ? "return" : "purchase",
  vendor: str(r.vendor),
  date: str(r.date),
  total: num(r.total),
  tax: num(r.tax),
  category: str(r.category),
  splits: (r.splits as Receipt["splits"]) ?? undefined,
  lineItems: (r.line_items as Receipt["lineItems"]) ?? undefined,
  note: (r.note as string) ?? undefined,
  imagePath: (r.image_path as string) ?? null,
  image: r.image_path ? urlFor.get(str(r.image_path)) : undefined,
  createdAt: str(r.created_at),
});
const toHours = (r: Row): HourEntry => ({
  id: str(r.id),
  workerId: str(r.worker_id),
  jobId: str(r.job_id),
  date: str(r.date),
  hours: num(r.hours),
  rate: num(r.rate),
  note: (r.note as string) ?? undefined,
  createdAt: str(r.created_at),
});
const toMember = (r: Row): TeamMember => ({
  userId: str(r.user_id),
  name: str(r.name),
  email: str(r.email),
  role: r.role === "owner" ? "owner" : "worker",
});
const toInvite = (r: Row): TeamInvite => ({
  id: str(r.id),
  email: str(r.email),
  workerId: (r.worker_id as string) ?? null,
  acceptedAt: (r.accepted_at as string) ?? null,
  createdAt: str(r.created_at),
});

// ---------- writes ----------

function friendly(e: unknown, fallback: string): string {
  const msg = (e as { message?: string })?.message ?? "";
  const status = (e as { status?: number })?.status;
  if (/row-level security|permission denied/i.test(msg)) return "You don’t have permission to do that.";
  if (/rate limit|too many/i.test(msg) || status === 429) return "Too many emails were sent in the last hour. Try again later.";
  if (/fetch|network|Failed to fetch/i.test(msg)) return "No connection. Check your signal and try again.";
  return fallback;
}

// Saves run one at a time, in the order they were made (a receipt never reaches
// the database before the job it belongs to). While any are pending, <html> gets
// data-saving and the browser warns before the page is closed.
let saveQueue: Promise<void> = Promise.resolve();
let pendingSaves = 0;

function setSaving(n: number) {
  pendingSaves = n;
  if (typeof document !== "undefined") {
    if (n > 0) document.documentElement.dataset.saving = "1";
    else delete document.documentElement.dataset.saving;
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (e) => {
    if (pendingSaves > 0) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}

/** Update the in-memory copy now, save in the background, undo on failure. */
function mutate(apply: (d: AppData) => AppData, persist: (c: SupabaseClient) => Promise<void>) {
  if (!data || !companyId) throw new StoreError("Please log in again.");
  data = apply(data);
  emitData();
  setSaving(pendingSaves + 1);
  saveQueue = saveQueue
    .then(() => persist(sb()))
    .catch((e) => {
      console.error("JobTrack save failed:", e);
      toast(friendly(e, "Couldn’t save that change, so it was undone. Try again."), "error");
      reload();
    })
    .finally(() => setSaving(pendingSaves - 1));
}

async function q(p: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await p;
  if (error) throw error;
}

const newId = () => crypto.randomUUID();

async function uploadPhoto(c: SupabaseClient, receiptId: string, dataUrl: string): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  const ext = blob.type.includes("svg") ? "svg" : blob.type.includes("png") ? "png" : "jpg";
  const path = `${companyId}/${receiptId}.${ext}`;
  const { error } = await c.storage.from(PHOTOS).upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw error;
  return path;
}

// jobs

export function addJob(input: Omit<Job, "id" | "createdAt">): Job {
  const job: Job = { ...input, price: round2(input.price), id: newId(), createdAt: new Date().toISOString() };
  mutate(
    (d) => ({ ...d, jobs: [job, ...d.jobs] }),
    async (c) => {
      await q(c.from("jobs").insert({ id: job.id, company_id: companyId, name: job.name, customer: job.customer, address: job.address, status: job.status }));
      await q(c.from("job_prices").insert({ job_id: job.id, company_id: companyId, price: job.price }));
    },
  );
  return job;
}

export function updateJob(id: string, patch: Partial<Omit<Job, "id">>) {
  mutate(
    (d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }),
    async (c) => {
      const { price, ...rest } = patch;
      const row: Row = {};
      for (const k of ["name", "customer", "address", "status"] as const) if (k in rest) row[k] = rest[k];
      if (Object.keys(row).length) await q(c.from("jobs").update(row).eq("id", id));
      if (price !== undefined) await q(c.from("job_prices").upsert({ job_id: id, company_id: companyId, price: round2(price) }));
    },
  );
}

export function deleteJob(id: string) {
  const photos = (data?.receipts ?? []).filter((r) => r.jobId === id && r.imagePath).map((r) => r.imagePath!) ;
  mutate(
    (d) => ({
      ...d,
      jobs: d.jobs.filter((j) => j.id !== id),
      receipts: d.receipts.filter((r) => r.jobId !== id),
      hours: d.hours.filter((h) => h.jobId !== id),
    }),
    async (c) => {
      await q(c.from("jobs").delete().eq("id", id));
      if (photos.length) await c.storage.from(PHOTOS).remove(photos);
    },
  );
}

// receipts

function receiptRow(r: Omit<Receipt, "id" | "createdAt" | "image" | "imagePath">): Row {
  return {
    job_id: r.jobId,
    kind: r.kind ?? "purchase",
    vendor: r.vendor,
    date: r.date,
    total: round2(r.total),
    tax: round2(r.tax ?? 0),
    category: r.category,
    splits: r.splits ?? null,
    line_items: r.lineItems ?? null,
    note: r.note ?? null,
  };
}

export function addReceipt(input: Omit<Receipt, "id" | "createdAt">): Receipt {
  const r: Receipt = { ...input, id: newId(), createdAt: new Date().toISOString() };
  mutate(
    (d) => ({ ...d, receipts: [r, ...d.receipts] }),
    async (c) => {
      const image_path = r.image?.startsWith("data:") ? await uploadPhoto(c, r.id, r.image) : null;
      await q(c.from("receipts").insert({ id: r.id, company_id: companyId, ...receiptRow(r), image_path }));
      if (image_path && data) data = { ...data, receipts: data.receipts.map((x) => (x.id === r.id ? { ...x, imagePath: image_path } : x)) };
    },
  );
  return r;
}

export function updateReceipt(id: string, patch: Partial<Omit<Receipt, "id">>) {
  const current = data?.receipts.find((r) => r.id === id);
  mutate(
    (d) => ({ ...d, receipts: d.receipts.map((r) => (r.id === id ? { ...r, ...patch } : r)) }),
    async (c) => {
      if (!current) return;
      const merged = { ...current, ...patch };
      const row = receiptRow(merged);
      if (patch.image?.startsWith("data:")) row.image_path = await uploadPhoto(c, id, patch.image);
      await q(c.from("receipts").update(row).eq("id", id));
    },
  );
}

export function deleteReceipt(id: string) {
  const path = data?.receipts.find((r) => r.id === id)?.imagePath;
  mutate(
    (d) => ({ ...d, receipts: d.receipts.filter((r) => r.id !== id) }),
    async (c) => {
      await q(c.from("receipts").delete().eq("id", id));
      if (path) await c.storage.from(PHOTOS).remove([path]);
    },
  );
}

// hours

export function addHours(input: Omit<HourEntry, "id" | "createdAt">): HourEntry {
  const h: HourEntry = { ...input, id: newId(), createdAt: new Date().toISOString() };
  mutate(
    (d) => ({ ...d, hours: [h, ...d.hours] }),
    (c) =>
      q(
        c.from("hours").insert({
          id: h.id,
          company_id: companyId,
          worker_id: h.workerId,
          job_id: h.jobId,
          date: h.date,
          hours: h.hours,
          rate: h.rate, // the database uses the worker's rate on file when a worker logs their own hours
          note: h.note ?? null,
        }),
      ),
  );
  return h;
}

export function updateHours(id: string, patch: Partial<Omit<HourEntry, "id">>) {
  mutate(
    (d) => ({ ...d, hours: d.hours.map((h) => (h.id === id ? { ...h, ...patch } : h)) }),
    async (c) => {
      const row: Row = {};
      if (patch.workerId !== undefined) row.worker_id = patch.workerId;
      if (patch.jobId !== undefined) row.job_id = patch.jobId;
      if (patch.date !== undefined) row.date = patch.date;
      if (patch.hours !== undefined) row.hours = patch.hours;
      if (patch.rate !== undefined) row.rate = patch.rate;
      if ("note" in patch) row.note = patch.note ?? null;
      await q(c.from("hours").update(row).eq("id", id));
    },
  );
}

export function deleteHours(id: string) {
  mutate(
    (d) => ({ ...d, hours: d.hours.filter((h) => h.id !== id) }),
    (c) => q(c.from("hours").delete().eq("id", id)),
  );
}

// workers

export function addWorker(name: string, rate: number): Worker {
  const w: Worker = { id: newId(), name, rate: round2(rate), userId: null };
  mutate(
    (d) => ({ ...d, workers: [...d.workers, w] }),
    (c) => q(c.from("workers").insert({ id: w.id, company_id: companyId, name: w.name, rate: w.rate })),
  );
  return w;
}

export function updateWorker(id: string, patch: Partial<Omit<Worker, "id">>) {
  mutate(
    (d) => ({ ...d, workers: d.workers.map((w) => (w.id === id ? { ...w, ...patch } : w)) }),
    async (c) => {
      const row: Row = {};
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.rate !== undefined) row.rate = round2(patch.rate);
      if (patch.archived !== undefined) row.archived = patch.archived;
      await q(c.from("workers").update(row).eq("id", id));
      if (patch.name !== undefined) {
        const uid = data?.workers.find((w) => w.id === id)?.userId;
        if (uid) await q(c.from("members").update({ name: patch.name }).eq("user_id", uid));
      }
    },
  );
}

/** Archives workers with logged hours (keeps their name on old entries), deletes the rest, and revokes their login. */
export function removeWorker(id: string) {
  const w = data?.workers.find((x) => x.id === id);
  const used = data?.hours.some((h) => h.workerId === id) ?? false;
  mutate(
    (d) => ({
      ...d,
      workers: used
        ? d.workers.map((x) => (x.id === id ? { ...x, archived: true, userId: null } : x))
        : d.workers.filter((x) => x.id !== id),
      team: d.team && {
        members: d.team.members.filter((m) => m.userId !== w?.userId),
        invites: d.team.invites.filter((i) => i.workerId !== id),
      },
    }),
    async (c) => {
      if (w?.userId) await q(c.from("members").delete().eq("user_id", w.userId));
      await q(c.from("invites").delete().eq("worker_id", id).is("accepted_at", null));
      if (used) await q(c.from("workers").update({ archived: true, user_id: null }).eq("id", id));
      else await q(c.from("workers").delete().eq("id", id));
    },
  );
}

// settings

export function updateSettings(patch: Partial<Settings>) {
  mutate(
    (d) => ({ ...d, settings: { ...d.settings, ...patch } }),
    async (c) => {
      const row: Row = {};
      if (patch.companyName !== undefined) row.name = patch.companyName;
      if (patch.brandColor !== undefined) row.brand_color = patch.brandColor;
      if (patch.accentColor !== undefined) row.accent_color = patch.accentColor;
      if (patch.font !== undefined) row.font = patch.font;
      if (patch.categories !== undefined) row.categories = patch.categories;
      if (Object.keys(row).length) await q(c.from("companies").update(row).eq("id", companyId));
    },
  );
  if (patch.companyName && session) {
    session = { ...session, companyName: patch.companyName };
    emitSession();
  }
}

// ---------- company logo (public "logos" bucket, one folder per company) ----------

const LOGOS = "logos";
function logoPublicUrl(path: string): string {
  return sb().storage.from(LOGOS).getPublicUrl(path).data.publicUrl;
}

/** Resizes and uploads a new company logo, then removes the old one. Owners only. */
export async function setLogo(file: File): Promise<void> {
  if (!data || !companyId) throw new StoreError("Please log in again.");
  const { resizeToPng } = await import("./image");
  let dataUrl: string;
  try {
    dataUrl = await resizeToPng(file, 512);
  } catch {
    throw new StoreError("That file couldn’t be opened as a picture. Try a PNG or JPG.");
  }
  const c = sb();
  const path = `${companyId}/logo-${Date.now()}.png`; // new name each time so phones don't show a cached old logo
  const { error: ue } = await c.storage.from(LOGOS).upload(path, dataUrlToBlob(dataUrl), { contentType: "image/png" });
  if (ue) throw new StoreError(friendly(ue, "Couldn’t upload the logo. Try again."));
  const { error: ce } = await c.from("companies").update({ logo_path: path }).eq("id", companyId);
  if (ce) {
    await c.storage.from(LOGOS).remove([path]);
    throw new StoreError(friendly(ce, "Couldn’t save the logo. Try again."));
  }
  await removeOtherLogos(c, path);
  data = { ...data, settings: { ...data.settings, logoUrl: logoPublicUrl(path) } };
  emitData();
}

export async function removeLogo(): Promise<void> {
  if (!data || !companyId) throw new StoreError("Please log in again.");
  const c = sb();
  const { error } = await c.from("companies").update({ logo_path: null }).eq("id", companyId);
  if (error) throw new StoreError(friendly(error, "Couldn’t remove the logo. Try again."));
  await removeOtherLogos(c, null);
  data = { ...data, settings: { ...data.settings, logoUrl: null } };
  emitData();
}

async function removeOtherLogos(c: SupabaseClient, keep: string | null) {
  const { data: files } = await c.storage.from(LOGOS).list(companyId);
  const old = (files ?? []).map((f) => `${companyId}/${f.name}`).filter((p) => p !== keep);
  if (old.length) await c.storage.from(LOGOS).remove(old);
}

export function addCategory(name: string) {
  if (!data || data.settings.categories.includes(name)) return;
  updateSettings({ categories: [...data.settings.categories, name] });
}

/** Renames a category everywhere, including on existing receipts. */
export function renameCategory(from: string, to: string) {
  if (!data) return;
  const categories = data.settings.categories.map((c) => (c === from ? to : c)).filter((c, i, a) => a.indexOf(c) === i);
  const touched = data.receipts.filter(
    (r) => r.jobId !== null && (r.category === from || r.splits?.some((s) => s.category === from) || r.lineItems?.some((l) => l.category === from)),
  );
  const fix = (r: Receipt): Receipt => ({
    ...r,
    category: r.category === from ? to : r.category,
    splits: r.splits?.map((s) => (s.category === from ? { ...s, category: to } : s)),
    lineItems: r.lineItems?.map((l) => (l.category === from ? { ...l, category: to } : l)),
  });
  mutate(
    (d) => ({ ...d, settings: { ...d.settings, categories }, receipts: d.receipts.map((r) => (touched.includes(r) ? fix(r) : r)) }),
    async (c) => {
      await q(c.from("companies").update({ categories }).eq("id", companyId));
      for (const r of touched.map(fix)) {
        await q(c.from("receipts").update({ category: r.category, splits: r.splits ?? null, line_items: r.lineItems ?? null }).eq("id", r.id));
      }
    },
  );
}

/** Replaces this company's jobs, receipts, hours and unlinked workers with the sample data. Keeps logins, colors and name. */
export function resetDemoData() {
  if (!data) throw new StoreError("Please log in again.");
  const seed = buildSeed();
  const idMap = new Map<string, string>();
  const map = (old: string) => {
    if (!idMap.has(old)) idMap.set(old, newId());
    return idMap.get(old)!;
  };
  const linked = data.workers.filter((w) => w.userId);
  const workers = [...linked, ...seed.workers.map((w) => ({ ...w, id: map(w.id), userId: null }))];
  const jobs = seed.jobs.map((j) => ({ ...j, id: map(j.id) }));
  const receipts = seed.receipts.map((r) => ({ ...r, id: map(r.id), jobId: r.jobId && map(r.jobId) }));
  const hours = seed.hours.map((h) => ({ ...h, id: map(h.id), jobId: map(h.jobId), workerId: map(h.workerId) }));
  const oldPhotos = data.receipts.map((r) => r.imagePath).filter(Boolean) as string[];
  mutate(
    (d) => ({ ...d, workers, jobs, receipts, hours }),
    async (c) => {
      await q(c.from("hours").delete().eq("company_id", companyId));
      await q(c.from("receipts").delete().eq("company_id", companyId));
      await q(c.from("jobs").delete().eq("company_id", companyId));
      await q(c.from("workers").delete().eq("company_id", companyId).is("user_id", null));
      if (oldPhotos.length) await c.storage.from(PHOTOS).remove(oldPhotos);
      const sw = seed.workers.map((w) => ({ id: map(w.id), company_id: companyId, name: w.name, rate: w.rate }));
      await q(c.from("workers").insert(sw));
      await q(c.from("jobs").insert(jobs.map((j) => ({ id: j.id, company_id: companyId, name: j.name, customer: j.customer, address: j.address, status: j.status }))));
      await q(c.from("job_prices").insert(jobs.map((j) => ({ job_id: j.id, company_id: companyId, price: j.price }))));
      // Rows first so the numbers are safe quickly; photos follow.
      await q(c.from("receipts").insert(receipts.map((r) => ({ id: r.id, company_id: companyId, ...receiptRow(r), image_path: null }))));
      await q(
        c.from("hours").insert(
          hours.map((h) => ({ id: h.id, company_id: companyId, worker_id: h.workerId, job_id: h.jobId, date: h.date, hours: h.hours, rate: h.rate, note: h.note ?? null })),
        ),
      );
      await Promise.all(
        receipts
          .filter((r) => r.image?.startsWith("data:"))
          .map(async (r) => {
            const image_path = await uploadPhoto(c, r.id, r.image!);
            await q(c.from("receipts").update({ image_path }).eq("id", r.id));
          }),
      );
      reload(); // pick up photo links
    },
  );
}

// ---------- sign-in ----------

function authError(e: { message?: string; status?: number; code?: string } | null, fallback: string): StoreError {
  const msg = e?.message ?? "";
  if (/invalid login credentials/i.test(msg)) return new StoreError("That email and password don’t match.");
  if (/email not confirmed/i.test(msg)) return new StoreError("Confirm your email first. Check your inbox for the link.");
  if (/already registered|already been registered|user_already_exists/i.test(msg + (e?.code ?? "")))
    return new StoreError("An account with that email already exists. Log in instead.");
  if (/signups not allowed|otp_disabled|user not found/i.test(msg)) return new StoreError("No account found for that email.");
  if (/rate limit|security purposes/i.test(msg) || e?.status === 429)
    return new StoreError("Too many emails were sent recently. Wait a few minutes and try again.");
  if (/password/i.test(msg) && /(short|weak|characters)/i.test(msg)) return new StoreError("Use a password with at least 6 characters.");
  return new StoreError(fallback);
}

const origin = () => (typeof window === "undefined" ? "" : window.location.origin);

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw authError(error, "Couldn’t log in. Try again.");
}

export async function signInDemo(): Promise<void> {
  throw new StoreError("The demo login is only in the demo version.");
}

/** Creates an owner account and a new company. Returns needsConfirm when Supabase emails a confirmation link first. */
export async function signUp(input: { name: string; companyName: string; email: string; password: string }): Promise<{ needsConfirm: boolean }> {
  const { data: res, error } = await sb().auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: { data: { name: input.name.trim(), company_name: input.companyName.trim() }, emailRedirectTo: origin() + "/" },
  });
  if (error) throw authError(error, "Couldn’t create the account. Try again.");
  // Supabase hides "already registered" behind an empty identities list.
  if (res.user && res.user.identities?.length === 0) throw new StoreError("An account with that email already exists. Log in instead.");
  return { needsConfirm: !res.session };
}

export async function sendLoginLink(email: string): Promise<void> {
  const { error } = await sb().auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: false, emailRedirectTo: origin() + "/" },
  });
  if (error) throw authError(error, "Couldn’t send the login link. Try again.");
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await sb().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: origin() + "/?setpw=1" });
  if (error) throw authError(error, "Couldn’t send the reset email. Try again.");
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await sb().auth.updateUser({ password });
  if (error) throw authError(error, "Couldn’t save the password. Try again.");
}

export async function signOut(): Promise<void> {
  await sb().auth.signOut();
}

// ---------- team (owners) ----------

async function sendInviteEmail(email: string, name: string): Promise<{ emailSent: boolean; note?: string }> {
  const { error } = await sb().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: origin() + "/?setpw=1", data: { name } },
  });
  if (!error) return { emailSent: true };
  console.error("Invite email failed:", error);
  return { emailSent: false, note: authError(error, "The invite email couldn’t be sent.").message };
}

/** Adds a worker with their own login: creates their pay record, the invite, and emails a login link. */
export async function inviteWorker(input: { name: string; email: string; rate: number }): Promise<{ emailSent: boolean; note?: string }> {
  if (!data || !companyId) throw new StoreError("Please log in again.");
  const email = input.email.trim().toLowerCase();
  if (data.team?.invites.some((i) => i.email === email) || data.team?.members.some((m) => m.email === email)) {
    throw new StoreError("That email is already on your team.");
  }
  const c = sb();
  const worker: Worker = { id: newId(), name: input.name.trim(), rate: round2(input.rate), userId: null };
  const invite: TeamInvite = { id: newId(), email, workerId: worker.id, acceptedAt: null, createdAt: new Date().toISOString() };
  const { error: we } = await c.from("workers").insert({ id: worker.id, company_id: companyId, name: worker.name, rate: worker.rate });
  if (we) throw new StoreError(friendly(we, "Couldn’t add the worker. Try again."));
  const { error: ie } = await c.from("invites").insert({ id: invite.id, company_id: companyId, email, role: "worker", worker_id: worker.id });
  if (ie) {
    await c.from("workers").delete().eq("id", worker.id);
    throw new StoreError(/duplicate|unique/i.test(ie.message) ? "That email was already invited." : friendly(ie, "Couldn’t save the invite. Try again."));
  }
  data = { ...data, workers: [...data.workers, worker], team: { members: data.team?.members ?? [], invites: [...(data.team?.invites ?? []), invite] } };
  emitData();
  const result = await sendInviteEmail(email, worker.name);
  reload(); // the invite may already be linked to a new login
  return result;
}

export async function resendInvite(email: string): Promise<{ emailSent: boolean; note?: string }> {
  const w = data?.workers.find((x) => x.id === data?.team?.invites.find((i) => i.email === email)?.workerId);
  return sendInviteEmail(email, w?.name ?? "");
}

export async function cancelInvite(id: string): Promise<void> {
  const { error } = await sb().from("invites").delete().eq("id", id);
  if (error) throw new StoreError(friendly(error, "Couldn’t cancel the invite."));
  if (data?.team) data = { ...data, team: { ...data.team, invites: data.team.invites.filter((i) => i.id !== id) } };
  emitData();
}

/** Takes away someone's login. Their worker record and past hours stay. */
export async function removeMember(userId: string): Promise<void> {
  const c = sb();
  const { error } = await c.from("members").delete().eq("user_id", userId);
  if (error) throw new StoreError(friendly(error, "Couldn’t remove that person."));
  await c.from("workers").update({ user_id: null }).eq("user_id", userId);
  reload();
}
