"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppData, useSession } from "@/lib/useAppData";
import {
  removeLogo,
  setLogo,
  addCategory,
  addWorker,
  cancelInvite,
  features,
  inviteWorker,
  removeMember,
  resendInvite,
  removeWorker,
  renameCategory,
  resetDemoData,
  signOut,
  StoreError,
  updateSettings,
  updateWorker,
} from "@/lib/store";
import { toast } from "@/lib/toast";
import { ACCENT_PRESETS, BRAND_PRESETS, FONT_OPTIONS, loadFontPreviews, readableOn } from "@/lib/theme";
import { DEFAULT_APPEARANCE, type Worker } from "@/lib/types";
import { parseMoney } from "@/components/JobForm";
import { CheckIcon, ChevronRightIcon, LogOutIcon, PlusIcon, ResetIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { PasswordForm } from "@/components/AppShell";
import { Button, Card, ConfirmButton, Field, inputClass, Loading, PageTitle, SectionLabel, Sheet } from "@/components/ui";

function guard(fn: () => void, ok?: string) {
  try {
    fn();
    if (ok) toast(ok);
    return true;
  } catch (e) {
    toast(e instanceof StoreError ? e.message : "Could not save. Try again.", "error");
    return false;
  }
}

export default function SettingsPage() {
  const data = useAppData();
  const account = useSession();
  const [worker, setWorker] = useState<Worker | "new" | null>(null);
  const [category, setCategory] = useState<string | "new" | null>(null);
  const [company, setCompany] = useState<string | null>(null);
  const [changingPw, setChangingPw] = useState(false);
  const [inviting, setInviting] = useState(false);
  const router = useRouter();
  useEffect(loadFontPreviews, []);
  if (!data || !account) return <Loading />;
  const logOut = () => {
    void signOut();
    router.replace("/");
  };
  const accountCard = (
    <Card className="mb-6 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-base font-bold text-on-brand">
          {account.name
            .split(/\s+/)
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-bold">{account.name}</div>
          <div className="truncate text-sm text-muted">{account.email}</div>
        </div>
        <Button variant="secondary" className="px-3" onClick={logOut}>
          <LogOutIcon size={18} /> Log out
        </Button>
      </div>
      {features.loginLink && (
        <Button variant="ghost" onClick={() => setChangingPw(true)}>
          Change password
        </Button>
      )}
    </Card>
  );
  const passwordSheet = (
    <Sheet open={changingPw} title="Change password" onClose={() => setChangingPw(false)}>
      <PasswordForm onDone={() => setChangingPw(false)} />
    </Sheet>
  );

  if (data.role === "worker") {
    return (
      <>
        <PageTitle sub={`${data.settings.companyName} · Worker`}>Settings</PageTitle>
        <SectionLabel>Account</SectionLabel>
        {accountCard}
        <p className="text-center text-sm text-muted">Pay rates, jobs and company settings are managed by the owner.</p>
        {passwordSheet}
      </>
    );
  }

  const s = data.settings;
  const workers = data.workers.filter((w) => !w.archived);
  const companyValue = company ?? s.companyName;

  return (
    <>
      <PageTitle>Settings</PageTitle>

      {/* Account */}
      <SectionLabel>Account</SectionLabel>
      {accountCard}

      {/* Company */}
      <SectionLabel>Company</SectionLabel>
      <Card className="mb-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (companyValue.trim() && guard(() => updateSettings({ companyName: companyValue.trim() }), "Company name saved")) setCompany(null);
          }}
          className="flex flex-col gap-3"
        >
          <Field label="Company name">
            {(id) => <input id={id} className={inputClass} value={companyValue} onChange={(e) => setCompany(e.target.value)} />}
          </Field>
          {company !== null && company !== s.companyName && <Button type="submit">Save name</Button>}
        </form>
      </Card>

      {/* Appearance */}
      <SectionLabel>Appearance</SectionLabel>
      <Card className="mb-6 flex flex-col gap-5">
        {/* Live preview */}
        <div className="overflow-hidden rounded-2xl bg-canvas ring-1 ring-line" aria-hidden="true">
          <div className="flex items-center gap-2.5 px-3 py-3">
            <Logo size={32} src={s.logoUrl} />
            <span className="text-[15px] font-bold">{s.companyName}</span>
          </div>
          <div className="mx-3 mb-3 rounded-2xl bg-brand p-3.5 text-on-brand">
            <div className="text-xs font-semibold opacity-80">Profit on active jobs</div>
            <div className="text-2xl font-bold">$647</div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full w-2/3 rounded-full bg-accent" />
            </div>
          </div>
        </div>

        <LogoPicker logoUrl={s.logoUrl ?? null} />

        <ColorPicker
          label="Main color"
          hint="Buttons, header logo and highlights"
          presets={BRAND_PRESETS}
          value={s.brandColor}
          onChange={(c) => guard(() => updateSettings({ brandColor: c }))}
        />
        <ColorPicker
          label="Accent color"
          hint={features.demoLogin ? "Progress bars, labor in charts, Demo login button" : "Progress bars and labor in charts"}
          presets={ACCENT_PRESETS}
          value={s.accentColor}
          onChange={(c) => guard(() => updateSettings({ accentColor: c }))}
        />

        <div>
          <div className="mb-2 text-sm font-semibold text-slate-700">Font</div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Font">
            {FONT_OPTIONS.map((f) => {
              const on = s.font === f;
              return (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => guard(() => updateSettings({ font: f }))}
                  className={`flex min-h-[56px] items-center justify-between gap-2 rounded-xl px-3 text-left transition ${
                    on ? "bg-brand/10 ring-2 ring-brand" : "bg-white ring-1 ring-line active:bg-slate-50"
                  }`}
                  style={{ fontFamily: f === "System" ? "ui-sans-serif, system-ui, sans-serif" : `"${f}", sans-serif` }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[16px] font-bold">{f}</span>
                    <span className="block text-sm text-muted">$1,450 · Aa</span>
                  </span>
                  {on && <CheckIcon size={18} className="shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>
        </div>

        {(s.brandColor !== DEFAULT_APPEARANCE.brandColor || s.accentColor !== DEFAULT_APPEARANCE.accentColor || s.font !== DEFAULT_APPEARANCE.font) && (
          <Button variant="ghost" onClick={() => guard(() => updateSettings({ ...DEFAULT_APPEARANCE }), "Look reset")}>
            <ResetIcon size={18} /> Reset to default look
          </Button>
        )}
      </Card>

      {features.team && data.team && (
        <TeamSection
          data={data}
          myId={account.id}
          onInvite={() => setInviting(true)}
        />
      )}

      <ListSection title="Workers" onAdd={() => setWorker("new")} addLabel="Add worker" empty="No workers yet. Add one to log hours.">
        {workers.map((w) => (
          <Row key={w.id} onClick={() => setWorker(w)} left={w.name} right={`$${w.rate}/hr`} />
        ))}
      </ListSection>

      <ListSection title="Categories" onAdd={() => setCategory("new")} addLabel="Add category">
        {s.categories.map((c) => (
          <Row key={c} onClick={() => setCategory(c)} left={c} right="Rename" />
        ))}
      </ListSection>

      {/* Demo only: the real (online) app has no sample-data reset. */}
      {features.demoLogin && (
        <>
        <SectionLabel>Demo data</SectionLabel>
        <Card className="mb-4">
          <p className="mb-3 text-[15px] text-muted">Replaces all jobs, workers, receipts and hours in this account with the sample data. Your colors and font stay.</p>
          <ConfirmButton className="w-full" confirmLabel="Tap again to erase and reset" onConfirm={() => guard(resetDemoData, "Demo data restored")}>
            Reset demo data
          </ConfirmButton>
        </Card>

        <p className="pb-4 text-center text-sm text-muted">Data is stored only in this browser.</p>
        </>
      )}

      <Sheet open={worker !== null} title={worker === "new" ? "Add worker" : "Edit worker"} onClose={() => setWorker(null)}>
        {worker !== null && (
          <WorkerForm
            key={worker === "new" ? "new" : worker.id}
            initial={worker === "new" ? undefined : worker}
            onSave={(name, rate) => {
              const ok =
                worker === "new"
                  ? guard(() => addWorker(name, rate), "Worker added")
                  : guard(() => updateWorker(worker.id, { name, rate }), "Worker saved");
              if (ok) setWorker(null);
            }}
            onRemove={
              worker === "new"
                ? undefined
                : () => {
                    if (guard(() => removeWorker(worker.id), "Worker removed")) setWorker(null);
                  }
            }
          />
        )}
      </Sheet>

      {passwordSheet}
      <Sheet open={inviting} title="Invite a worker" onClose={() => setInviting(false)}>
        {inviting && <InviteForm onDone={() => setInviting(false)} />}
      </Sheet>

      <Sheet open={category !== null} title={category === "new" ? "Add category" : "Rename category"} onClose={() => setCategory(null)}>
        {category !== null && (
          <CategoryForm
            key={category}
            initial={category === "new" ? "" : category}
            existing={s.categories}
            onSave={(name) => {
              const ok =
                category === "new"
                  ? guard(() => addCategory(name), "Category added")
                  : guard(() => renameCategory(category, name), "Category renamed");
              if (ok) setCategory(null);
            }}
          />
        )}
      </Sheet>
    </>
  );
}

function LogoPicker({ logoUrl }: { logoUrl: string | null }) {
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return toast("That picture is too big. Use one under 15 MB.", "error");
    setBusy(true);
    try {
      await setLogo(file);
      toast("Logo updated");
    } catch (e) {
      toast(e instanceof StoreError ? e.message : "Couldn’t upload the logo. Try again.", "error");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className="text-sm font-semibold text-slate-700">Logo</div>
      <div className="mb-2 text-sm text-muted">Shows in the header for your whole team. A square PNG with a clear background looks best.</div>
      <div className="flex items-center gap-3">
        <Logo size={64} src={logoUrl} />
        <div className="flex flex-1 flex-wrap gap-2">
          <label
            className={`inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl bg-white px-4 font-semibold text-ink ring-1 ring-line active:bg-slate-50 ${busy ? "pointer-events-none opacity-50" : ""}`}
          >
            {busy ? "Uploading…" : logoUrl ? "Change logo" : "Upload logo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/*"
              className="sr-only"
              data-testid="logo-input"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {logoUrl && (
            <Button
              variant="ghost"
              className="text-loss"
              disabled={busy}
              onClick={() =>
                removeLogo().then(
                  () => toast("Logo removed"),
                  (e) => toast(e instanceof StoreError ? e.message : "Couldn’t remove the logo.", "error"),
                )
              }
            >
              Remove
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function ColorPicker({
  label,
  hint,
  presets,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  presets: { name: string; value: string }[];
  value: string;
  onChange: (hex: string) => void;
}) {
  const isCustom = !presets.some((p) => p.value.toLowerCase() === value.toLowerCase());
  return (
    <div>
      <div className="text-sm font-semibold text-slate-700">{label}</div>
      <div className="mb-2 text-sm text-muted">{hint}</div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {presets.map((p) => {
          const on = p.value.toLowerCase() === value.toLowerCase();
          return (
            <button
              key={p.value}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={p.name}
              title={p.name}
              onClick={() => onChange(p.value)}
              className={`flex h-12 w-12 items-center justify-center rounded-full ring-offset-2 transition ${on ? "ring-2 ring-ink" : "ring-1 ring-black/10"}`}
              style={{ background: p.value, color: readableOn(p.value) }}
            >
              {on && <CheckIcon size={20} strokeWidth={3} />}
            </button>
          );
        })}
        <label
          className={`relative flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-offset-2 ${isCustom ? "ring-2 ring-ink" : "ring-1 ring-line"}`}
          style={isCustom ? { background: value, color: readableOn(value) } : { background: "conic-gradient(#ef4444,#f59e0b,#22c55e,#06b6d4,#6366f1,#ec4899,#ef4444)" }}
          title="Custom color"
        >
          <span className="sr-only">Custom {label.toLowerCase()}</span>
          {isCustom ? <CheckIcon size={20} strokeWidth={3} /> : <PlusIcon size={20} className="rounded-full bg-white/90 text-ink" />}
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
    </div>
  );
}

function ListSection({
  title,
  children,
  onAdd,
  addLabel,
  empty,
}: {
  title: string;
  children: React.ReactNode[];
  onAdd: () => void;
  addLabel: string;
  empty?: string;
}) {
  return (
    <section className="mb-6">
      <SectionLabel>{title}</SectionLabel>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        {children.length === 0 && empty ? <li className="p-4 text-muted">{empty}</li> : children}
        <li>
          <button type="button" onClick={onAdd} className="flex min-h-[56px] w-full items-center gap-2 px-4 text-left text-[16px] font-semibold text-brand active:bg-slate-50">
            <PlusIcon size={20} /> {addLabel}
          </button>
        </li>
      </ul>
    </section>
  );
}

function Row({ left, right, onClick }: { left: string; right: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 text-left active:bg-slate-50">
        <span className="truncate text-[16px] font-semibold">{left}</span>
        <span className="flex shrink-0 items-center gap-1 text-[15px] text-muted tabular">
          {right} <ChevronRightIcon size={18} className="text-slate-300" />
        </span>
      </button>
    </li>
  );
}

function WorkerForm({
  initial,
  onSave,
  onRemove,
}: {
  initial?: Worker;
  onSave: (name: string, rate: number) => void;
  onRemove?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [rate, setRate] = useState(initial ? String(initial.rate) : "");
  const [error, setError] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const r = parseMoney(rate);
        if (!name.trim()) return setError("Enter a name.");
        if (r === null || r <= 0) return setError("Enter an hourly rate.");
        onSave(name.trim(), r);
      }}
    >
      <Field label="Name">{(id) => <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}</Field>
      <Field label="Hourly rate ($)" hint={initial ? "A new rate applies to hours logged from now on." : undefined}>
        {(id) => <input id={id} className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="35" />}
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit">Save worker</Button>
      {onRemove && (
        <>
          <p className="mt-2 text-sm text-muted">Hours this worker already logged stay on their jobs.</p>
          <ConfirmButton onConfirm={onRemove} confirmLabel="Tap again to remove">
            Remove worker
          </ConfirmButton>
        </>
      )}
    </form>
  );
}

function CategoryForm({ initial, existing, onSave }: { initial: string; existing: string[]; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const n = name.trim();
        if (!n) return setError("Enter a name.");
        if (n !== initial && existing.includes(n)) return setError("That category already exists.");
        onSave(n);
      }}
    >
      <Field label="Category name" hint={initial ? "Existing receipts in this category are renamed too." : undefined}>
        {(id) => <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit">Save category</Button>
    </form>
  );
}

function TeamSection({ data, myId, onInvite }: { data: NonNullable<ReturnType<typeof useAppData>>; myId: string; onInvite: () => void }) {
  const team = data.team!;
  const pending = team.invites.filter((i) => !i.acceptedAt && !team.members.some((m) => m.email === i.email));
  const [busyId, setBusyId] = useState<string | null>(null);
  const workerName = (id: string | null) => data.workers.find((w) => w.id === id)?.name;
  return (
    <section className="mb-6">
      <SectionLabel right={`${team.members.length} with logins`}>Team</SectionLabel>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
        {team.members.map((m) => (
          <li key={m.userId} className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-2">
            <div className="min-w-0">
              <div className="truncate text-[16px] font-semibold">
                {m.name || m.email} {m.userId === myId && <span className="text-sm font-normal text-muted">(you)</span>}
              </div>
              <div className="truncate text-sm text-muted">
                {m.role === "owner" ? "Owner" : "Worker"} · {m.email}
              </div>
            </div>
            {m.userId !== myId && (
              <ConfirmButton
                className="min-h-[44px] shrink-0 px-3 text-[15px]"
                confirmLabel="Tap to confirm"
                onConfirm={() =>
                  removeMember(m.userId).then(
                    () => toast(`${m.name || m.email} can no longer log in`),
                    (e) => toast(e instanceof StoreError ? e.message : "Couldn’t remove them.", "error"),
                  )
                }
              >
                Remove login
              </ConfirmButton>
            )}
          </li>
        ))}
        {pending.map((i) => (
          <li key={i.id} className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-2">
            <div className="min-w-0">
              <div className="truncate text-[16px] font-semibold">{workerName(i.workerId) ?? i.email}</div>
              <div className="truncate text-sm text-muted">Invite sent · {i.email}</div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Button
                variant="ghost"
                className="min-h-[48px] px-2 text-[15px]"
                disabled={busyId === i.id}
                onClick={async () => {
                  setBusyId(i.id);
                  const r = await resendInvite(i.email).catch(() => ({ emailSent: false, note: undefined }));
                  setBusyId(null);
                  toast(r.emailSent ? "Invite sent again" : (r.note ?? "Couldn’t send the email."), r.emailSent ? "ok" : "error");
                }}
              >
                Resend
              </Button>
              <Button
                variant="ghost"
                className="min-h-[48px] px-2 text-[15px] text-loss"
                onClick={() => cancelInvite(i.id).then(() => toast("Invite canceled"), () => toast("Couldn’t cancel.", "error"))}
              >
                Cancel
              </Button>
            </div>
          </li>
        ))}
        <li>
          <button type="button" onClick={onInvite} className="flex min-h-[56px] w-full items-center gap-2 px-4 text-left text-[16px] font-semibold text-brand active:bg-slate-50">
            <PlusIcon size={20} /> Invite a worker
          </button>
        </li>
      </ul>
      <p className="mt-2 px-1 text-sm text-muted">Workers can log their own hours and see job addresses. They can’t see prices, receipts or anyone else’s pay.</p>
    </section>
  );
}

function InviteForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rate, setRate] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const r = parseMoney(rate);
        if (!name.trim()) return setError("Enter their name.");
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
        if (r === null || r <= 0) return setError("Enter their hourly rate.");
        setBusy(true);
        setError("");
        try {
          const res = await inviteWorker({ name: name.trim(), email, rate: r });
          toast(res.emailSent ? `Invite emailed to ${email.trim()}` : `${name.trim()} was added, but the email didn’t send: ${res.note ?? "try Resend later."}`, res.emailSent ? "ok" : "error");
          onDone();
        } catch (err) {
          setError(err instanceof StoreError ? err.message : "Couldn’t send the invite. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-[15px] text-muted">They’ll get an email with a link that logs them in, then they choose a password.</p>
      <Field label="Name">{(id) => <input id={id} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}</Field>
      <Field label="Email">
        {(id) => <input id={id} type="email" autoComplete="off" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <Field label="Hourly rate ($)" hint="Used to work out labor cost. They can see their own rate.">
        {(id) => <input id={id} className={inputClass} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="35" />}
      </Field>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Sending…" : "Send invite"}
      </Button>
    </form>
  );
}
