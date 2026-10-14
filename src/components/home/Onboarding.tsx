"use client";

import { useState } from "react";

const KEY = "bookquests.onboarding.v1";

export function hasSeenOnboarding(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "done";
  } catch {
    return true;
  }
}

function markOnboardingDone(): void {
  try {
    window.localStorage.setItem(KEY, "done");
  } catch {
    // Storage refused; the tour simply shows again next visit.
  }
}

const STEPS: Array<{ title: string; body: string }> = [
  {
    title: "Welcome to the library",
    body: "Your account keeps your shelves, stacks, and sheet on every device you sign in from. Here's what you can do in here.",
  },
  {
    title: "Search and shelve",
    body: "In your Library, search the catalog and stack anything that looks interesting. Start a book whenever you're ready.",
  },
  {
    title: "Log as you read",
    body: "Log the page you're on during a reading session, mark books finished when you get there, or set them down guilt-free. Every page feeds your card.",
  },
  {
    title: "Pick your favorites",
    body: "On your Sheet, choose up to five finished books to display as favorites for everyone who visits your profile.",
  },
  {
    title: "Ask the front desk",
    body: "Tell it your mood — how dark, how long — and it picks a book and slides it onto your stack.",
  },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;

  function finish() {
    markOnboardingDone();
    onDone();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 sm:items-center">
      <div className="w-full max-w-md rounded-t-2xl border border-line bg-surface p-6 sm:rounded-2xl">
        <p className="text-center text-[11px] uppercase tracking-wide text-muted">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 className="mt-2 text-center font-display text-2xl font-semibold text-ink">
          {STEPS[step].title}
        </h2>
        <p className="mt-3 text-center text-sm leading-6 text-muted">
          {STEPS[step].body}
        </p>
        <div className="mt-5 flex justify-center gap-1.5">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-6 rounded-full ${i === step ? "bg-gold" : "bg-line"}`}
            />
          ))}
        </div>
        <button onClick={last ? finish : () => setStep(step + 1)} className="btn-primary mt-6 w-full">
          {last ? "Start reading" : "Next"}
        </button>
      </div>
    </div>
  );
}
