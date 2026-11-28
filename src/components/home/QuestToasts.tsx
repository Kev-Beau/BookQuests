"use client";

import { useEffect, useState } from "react";
import type { QuestEvent } from "@/lib/quests";

// Completions arrive from evaluateQuests; progress pings are built by the
// caller when a board diff shows movement on an unfinished quest.
export type ToastEvent = QuestEvent | {
  kind: "progress";
  title: string;
  detail: string;
};

// Completion = celebratory pop card; progress = quiet pill. Auto-dismisses;
// cards can also be dismissed immediately.
export default function QuestToasts({
  events,
  onDismiss,
}: {
  events: ToastEvent[];
  onDismiss?: () => void;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (events.length === 0) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [events]);

  if (!visible || events.length === 0) return null;

  function dismiss() {
    setVisible(false);
    onDismiss?.();
  }

  const completions = events.filter((e) => e.kind !== "progress");
  const progress = events.filter((e) => e.kind === "progress").slice(0, 2);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2 px-4">
      {completions.map((e, i) => (
        <div
          key={`c-${i}`}
          className="animate-quest-pop pointer-events-auto relative w-full max-w-sm rounded-2xl border border-gold/50 bg-surface p-4 text-center shadow-lg"
        >
          <button
            onClick={dismiss}
            aria-label="Dismiss"
            className="absolute right-2 top-2 px-1 text-sm text-muted hover:text-ink"
          >
            ✕
          </button>
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-gold text-lg font-bold text-surface">
            ✓
          </span>
          <p className="mt-2 font-display text-lg font-semibold text-ink">
            {e.kind === "quest" ? "Quest complete!" : "Achievement earned!"}
          </p>
          <p className="text-sm text-ink">{e.title}</p>
          <p className="mt-0.5 text-xs font-semibold text-gold">{e.detail}</p>
        </div>
      ))}
      {progress.map((e, i) => (
        <div
          key={`p-${i}`}
          className="animate-toast-in pointer-events-auto rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink shadow"
        >
          <span className="font-semibold">{e.title}</span> · {e.detail}
        </div>
      ))}
    </div>
  );
}
