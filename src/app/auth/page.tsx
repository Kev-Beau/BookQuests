"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cloudConfigured, supabase } from "@/lib/supabase";
import { syncOnLogin } from "@/lib/cloud";
import { QUIZ_RESULT_KEY } from "@/lib/player";

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"];

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center">
          <p className="text-lg text-muted">Opening the front desk.</p>
        </main>
      }
    >
      <AuthForm />
    </Suspense>
  );
}

function AuthForm() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(
    params.get("mode") === "signup" ? "signup" : "signin"
  );
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState("Prefer not to say");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError("The cloud is not configured on this device.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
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
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function finalizeSignup() {
    if (!supabase) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName, gender },
        },
      });
      if (error) {
        setError(error.message);
        setStep(1);
        return;
      }
      if (!data.session) {
        setNotice(
          `Account created! We sent a confirmation link to ${email}. Click it, then sign in — your card will be waiting.`
        );
        setMode("signin");
        setStep(1);
        return;
      }
      await syncOnLogin();
      window.location.href = "/";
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

  // Sign-in: single step.
  if (mode === "signin") {
    return (
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-16">
        <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          The front desk
        </p>
        <h1 className="text-center font-display text-3xl font-semibold text-ink">
          Sign in
        </h1>
        <p className="mt-2 text-center text-sm leading-6 text-muted">
          Your shelves, stacks, and sheet are waiting where you left them.
        </p>

        <form onSubmit={submitSignIn} autoComplete="on" className="mt-8 space-y-4">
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
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
          />
          {error && <p className="text-sm text-gold">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="btn-primary w-full disabled:opacity-60"
          >
            {busy ? "..." : "Sign in"}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            onClick={() => {
              setMode("signup");
              setError(null);
              setNotice(null);
            }}
            className="text-sm text-muted underline-offset-4 hover:underline"
          >
            New here? Create an account
          </button>
          <Link href="/" className="text-muted underline-offset-4 hover:underline">
            Back to the door
          </Link>
        </div>
      </main>
    );
  }

  // Sign-up: two steps — credentials, then profile with live preview.
  const named = (() => {
    try {
      const raw = window.localStorage.getItem(QUIZ_RESULT_KEY);
      return raw ? (JSON.parse(raw).classId as string | undefined) : undefined;
    } catch {
      return undefined;
    }
  })();

  const step2 = (
    <div>
      <p className="mt-1 text-sm leading-6 text-muted">
        Last part: put a name on the account so other readers can find you.
      </p>

      <div className="mt-5">
        <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
          Display name
        </label>
        <input
          type="text"
          required
          maxLength={30}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="What should the shelves call you?"
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
        />
      </div>

      <div className="mt-5">
        <label className="mb-2 block text-sm font-semibold uppercase tracking-wide text-muted">
          Gender
        </label>
        <div className="grid grid-cols-2 gap-2">
          {GENDERS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGender(g)}
              className={`rounded-xl border px-3 py-2.5 text-sm text-ink transition-colors ${
                gender === g
                  ? "border-gold bg-surface font-semibold"
                  : "border-line bg-surface"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-center text-[11px] uppercase tracking-wide text-muted">
          Your card so far
        </p>
        <div className="rounded-2xl border border-line bg-surface p-4 text-center">
          {named ? (
            <p className="font-display text-lg font-semibold text-ink">
              {named.charAt(0).toUpperCase() + named.slice(1)}
            </p>
          ) : (
            <p className="font-display text-lg font-semibold text-ink">
              Your card awaits its name
            </p>
          )}
          <p className="mt-1 text-sm text-muted">
            {displayName || "Your display name"} · {gender}
          </p>
          <p className="mt-2 text-xs leading-5 text-muted">
            Finish the quiz inside and this card fills with your class,
            level, and shelf stats.
          </p>
        </div>
      </div>

      {error && <p className="mt-4 text-center text-sm text-gold">{error}</p>}

      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          onClick={finalizeSignup}
          disabled={busy || !displayName.trim()}
          className="btn-primary w-full disabled:opacity-60"
        >
          {busy ? "Creating..." : "Create account"}
        </button>
        <button
          onClick={() => setStep(1)}
          className="text-muted underline-offset-4 hover:underline"
        >
          Back
        </button>
      </div>
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-28 pt-16">
      <p className="mb-2 text-center font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        The front desk
      </p>
      <h1 className="text-center font-display text-3xl font-semibold text-ink">
        Create an account
      </h1>
      <p className="mt-2 text-center text-sm leading-6 text-muted">
        Free, and it keeps your shelves on every device you sign in from.
      </p>

      {step === 1 && (
        <div>
          <form onSubmit={(e) => { e.preventDefault(); setStep(2); }} autoComplete="on" className="mt-8 space-y-4">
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
              placeholder="Password (6+ characters)"
              autoComplete="new-password"
              className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-lg text-ink outline-none placeholder:text-muted/60 focus:border-gold"
            />
            <button type="submit" className="btn-primary w-full">
              Next
            </button>
          </form>
          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className="text-sm text-muted underline-offset-4 hover:underline"
            >
              Already have an account? Sign in
            </button>
            <Link href="/" className="text-muted underline-offset-4 hover:underline">
              Back to the door
            </Link>
          </div>
        </div>
      )}

      {step === 2 && step2}
    </main>
  );
}
