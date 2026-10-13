"use client";

import { useState } from "react";
import Link from "next/link";
import { cloudConfigured, supabase } from "@/lib/supabase";
import { syncOnLogin } from "@/lib/cloud";

export default function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError("The cloud is not configured on this device.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setError(error.message);
        } else if (!data.session) {
          setNotice(
            "Account created. Check your email to confirm it, then sign in."
          );
          setMode("signin");
        } else {
          await syncOnLogin();
          window.location.href = "/";
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          setError(error.message);
        } else {
          await syncOnLogin();
          window.location.href = "/";
        }
      }
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!cloudConfigured) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-2xl font-semibold text-ink">
          Cloud not configured
        </h1>
        <p className="text-sm leading-6 text-muted">
          Supabase keys are missing from this device's environment.
        </p>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-16">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The front desk
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        {mode === "signin" ? "Sign in" : "Create an account"}
      </h1>
      <p className="mt-2 text-center text-sm leading-6 text-muted">
        One account keeps your shelves, stacks, and sheet on every device.
      </p>

      <form onSubmit={submit} autoComplete="on" className="mt-8 space-y-4">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          autoComplete="email"
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
        />
        {error && <p className="text-sm text-gold">{error}</p>}
        {notice && <p className="text-sm leading-6 text-muted">{notice}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
          {busy ? "..." : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-3">
        <button
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setNotice(null);
          }}
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          {mode === "signin"
            ? "New here? Create an account"
            : "Already named? Sign in"}
        </button>
        <Link href="/" className="text-muted underline-offset-4 hover:underline">
          Back to the door
        </Link>
      </div>
    </main>
  );
}
