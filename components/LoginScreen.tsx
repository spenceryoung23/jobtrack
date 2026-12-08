"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DEMO_LOGIN, features, sendLoginLink, sendPasswordReset, signIn, signInDemo, signUp, StoreError } from "@/lib/store";
import { BuildingIcon, LockIcon, MailIcon, UserIcon, ZapIcon } from "./icons";
import { Logo } from "./Logo";
import { lastLogo } from "@/lib/theme";
import { Button } from "./ui";

type Mode = "login" | "signup" | "link" | "reset" | "sent";

export function LoginScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sentText, setSentText] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const [logo] = useState(() => (typeof window === "undefined" ? null : lastLogo()));

  const go = (m: Mode) => {
    setError("");
    setMode(m);
  };

  async function run(fn: () => Promise<unknown>, after?: () => void) {
    setError("");
    setBusy(true);
    try {
      await fn();
      if (after) after();
      else router.replace("/"); // always land on Jobs after signing in
    } catch (e) {
      setError(e instanceof StoreError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const validEmail = () => /^\S+@\S+\.\S+$/.test(email.trim());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "login") {
      if (!email.trim() || !password) return setError("Enter your email and password.");
      return run(() => signIn(email, password));
    }
    if (mode === "link" || mode === "reset") {
      if (!validEmail()) return setError("Enter the email you use for JobTrack.");
      return run(
        () => (mode === "link" ? sendLoginLink(email) : sendPasswordReset(email)),
        () => {
          setSentText(
            mode === "link"
              ? `We emailed a login link to ${email.trim()}. Open it on this phone to log in.`
              : `We emailed a link to ${email.trim()}. Open it on this phone to choose a new password.`,
          );
          setMode("sent");
        },
      );
    }
    if (!name.trim()) return setError("Enter your name.");
    if (!company.trim()) return setError("Enter your company name.");
    if (!validEmail()) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Use a password with at least 6 characters.");
    let needsConfirm = false;
    return run(
      async () => {
        needsConfirm = (await signUp({ name, companyName: company, email, password })).needsConfirm;
      },
      () => {
        if (needsConfirm) {
          setSentText(`We emailed a confirmation link to ${email.trim()}. Open it to finish setting up ${company.trim()}, then log in.`);
          setMode("sent");
        } else router.replace("/");
      },
    );
  }

  const titles: Record<Mode, string> = {
    login: "",
    signup: "Create your company account",
    link: "Log in with an email link",
    reset: "Reset your password",
    sent: "Check your email",
  };

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col px-6 pt-[max(3rem,env(safe-area-inset-top))] pb-8">
      <div className="flex flex-col items-center text-center">
        <Logo size={80} src={logo} />
        <h1 className="mt-5 text-[26px] leading-tight font-bold tracking-tight">JobTrack</h1>
        <p className="mt-1 text-[15px] text-muted">Know which jobs make money</p>
      </div>

      {mode === "login" && DEMO_LOGIN && (
        <>
          <Button variant="accent" className="mt-10 w-full" disabled={busy} onClick={() => run(signInDemo)}>
            <ZapIcon size={20} /> Demo login
          </Button>
          <div className="my-6 flex items-center gap-3 text-sm text-muted">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      {mode === "login" && !DEMO_LOGIN && <div className="mt-10" />}
      {mode !== "login" && <h2 className="mt-10 mb-4 text-center text-lg font-bold">{titles[mode]}</h2>}

      {mode === "sent" ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="flex items-start gap-3 rounded-2xl bg-white p-4 text-[15px] ring-1 ring-line">
            <MailIcon size={22} className="mt-0.5 shrink-0 text-brand" />
            {sentText}
          </p>
          <p className="text-center text-sm text-muted">No email after a few minutes? Check spam, or try again.</p>
          <Button variant="secondary" onClick={() => go("login")}>
            Back to log in
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          {mode === "signup" && (
            <>
              <IconInput icon={<UserIcon size={20} />} label="Your name" value={name} onChange={setName} autoComplete="name" />
              <IconInput icon={<BuildingIcon size={20} />} label="Company name" value={company} onChange={setCompany} autoComplete="organization" />
            </>
          )}
          <IconInput
            icon={<MailIcon size={20} />}
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="email"
            placeholder={mode === "login" && DEMO_LOGIN ? DEMO_LOGIN.email : "you@company.com"}
          />
          {(mode === "login" || mode === "signup") && (
            <IconInput
              icon={<LockIcon size={20} />}
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2.5 text-[15px] font-semibold text-loss">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "One moment…" : { login: "Log in", signup: "Create account", link: "Email me a login link", reset: "Email me a reset link", sent: "" }[mode]}
          </Button>
          {mode === "login" && features.loginLink && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="px-2 text-[15px]" onClick={() => go("link")}>
                Email me a link
              </Button>
              <Button variant="secondary" className="px-2 text-[15px]" onClick={() => go("reset")}>
                Forgot password?
              </Button>
            </div>
          )}
        </form>
      )}

      {mode !== "sent" && (
        <button type="button" className="mt-4 min-h-[48px] text-[15px] font-semibold text-brand" onClick={() => go(mode === "login" ? "signup" : "login")}>
          {mode === "login" ? "New company? Create an account" : "Back to log in"}
        </button>
      )}

      <p className="mt-auto pt-8 text-center text-xs text-muted">
        {DEMO_LOGIN ? (
          <>
            Demo with sample data. Accounts are saved on this device only.
            <br />
            Demo account: {DEMO_LOGIN.email} / {DEMO_LOGIN.password}
          </>
        ) : (
          <>Workers: ask your boss to invite you, then open the link in the email.</>
        )}
      </p>
    </div>
  );
}

function IconInput({
  icon,
  label,
  value,
  onChange,
  type = "text",
  autoComplete,
  placeholder,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
}) {
  return (
    <label className="flex min-h-[52px] items-center gap-3 rounded-xl bg-white px-3.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand">
      <span className="text-slate-400">{icon}</span>
      <span className="sr-only">{label}</span>
      <input
        aria-label={label}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder ?? label}
        className="min-w-0 flex-1 bg-transparent py-3 text-ink outline-none placeholder:text-slate-400"
      />
    </label>
  );
}
