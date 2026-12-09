"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAppData, useSession } from "@/lib/useAppData";
import { applyTheme, lastTheme, rememberLogo } from "@/lib/theme";
import { signOut, StoreError, updatePassword } from "@/lib/store";
import { toast } from "@/lib/toast";
import { Header } from "./Header";
import { TabBar } from "./TabBar";
import { Toaster } from "./Toaster";
import { LoginScreen } from "./LoginScreen";
import { Logo } from "./Logo";
import { Button, Card, inputClass, Loading, Sheet } from "./ui";

/** Wraps every screen: login when signed out, the account's colors and font, and first-time password setup. */
export function AppShell({ children }: { children: ReactNode }) {
  const account = useSession();
  const data = useAppData();
  const brandColor = data?.settings.brandColor;
  const accentColor = data?.settings.accentColor;
  const font = data?.settings.font;
  const logoUrl = data?.settings.logoUrl;
  const [askPassword, setAskPassword] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const pathname = usePathname();

  // Only the middle area scrolls, so start each screen at the top.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [pathname]);

  // Re-apply only when the look changes, not on every data edit.
  useEffect(() => {
    applyTheme(brandColor && accentColor && font ? { brandColor, accentColor, font } : lastTheme());
  }, [brandColor, accentColor, font]);

  useEffect(() => {
    if (data) rememberLogo(logoUrl);
  }, [data, logoUrl]);

  // Invite and password-reset emails link back with ?setpw=1: ask for a password once logged in.
  useEffect(() => {
    if (account && !account.orphan && new URLSearchParams(window.location.search).has("setpw")) {
      setAskPassword(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [account]);

  if (account === undefined) return <Loading />; // checking login / loading the company
  if (!account) {
    return (
      <>
        <LoginScreen />
        <Toaster />
      </>
    );
  }
  if (account.orphan) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6 text-center">
        <div className="flex justify-center">
          <Logo size={64} />
        </div>
        <h1 className="text-xl font-bold">You’re not on a company team</h1>
        <p className="text-muted">
          {account.email} is logged in, but isn’t linked to a company in JobTrack. Ask the company owner to invite this email, then log in again.
        </p>
        <Button variant="secondary" onClick={() => void signOut()}>
          Log out
        </Button>
        <Toaster />
      </div>
    );
  }
  // App-style layout: header and tab bar are fixed parts of the screen and only the
  // middle scrolls. A tab bar pinned to the window drifts on iPhone Safari as its
  // toolbar shrinks and grows while the page scrolls.
  return (
    <div className="app-shell flex flex-col">
      <Header />
      <main ref={mainRef} data-scroll-root className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-lg px-4 pt-2 pb-8">{children}</div>
      </main>
      <TabBar />
      <Toaster />
      <Sheet open={askPassword} title="Choose a password" onClose={() => setAskPassword(false)}>
        <PasswordForm
          intro="Set a password so you can log in on any phone without waiting for an email."
          onDone={() => setAskPassword(false)}
        />
      </Sheet>
    </div>
  );
}

/** Set or change the signed-in person's password. */
export function PasswordForm({ intro, onDone }: { intro?: string; onDone: () => void }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pw.length < 6) return setError("Use at least 6 characters.");
        setBusy(true);
        setError("");
        try {
          await updatePassword(pw);
          toast("Password saved");
          onDone();
        } catch (err) {
          setError(err instanceof StoreError ? err.message : "Couldn’t save the password. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {intro && <p className="text-[15px] text-muted">{intro}</p>}
      <label className="sr-only" htmlFor="new-password">
        New password
      </label>
      <input
        id="new-password"
        type="password"
        autoComplete="new-password"
        className={inputClass}
        placeholder="New password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        autoFocus
      />
      {error && <p className="rounded-xl bg-red-50 px-3 py-2.5 font-semibold text-loss">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}

// Re-exported so pages can show a simple “owners only” card.
export function OwnersOnly({ what }: { what: string }) {
  return (
    <Card className="py-8 text-center">
      <p className="text-lg font-bold">Only the owner can {what}</p>
      <p className="mt-1 text-muted">Ask your boss if something needs changing.</p>
    </Card>
  );
}
