import type { QuestState } from "@/lib/quests";

// One quest card, shared by the Lobby board and the quests page.
export default function QuestCard({
  state,
  periodLabel,
}: {
  state: QuestState;
  periodLabel: string;
}) {
  return (
    <div
      className={`relative rounded-xl border p-4 transition-colors ${
        state.done
          ? "border-gold/50 bg-surface opacity-60"
          : "border-line bg-surface"
      }`}
    >
      {state.done && (
        <span
          aria-label="Quest complete"
          className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-sm font-bold text-surface"
        >
          ✓
        </span>
      )}
      <div className="flex items-baseline justify-between gap-3 pr-4">
        <p
          className={`font-semibold ${
            state.done ? "text-muted" : "text-ink"
          }`}
        >
          {state.quest.title}
        </p>
        <span className="shrink-0 text-xs uppercase tracking-wide text-muted">
          {periodLabel}
        </span>
      </div>
      <p className="mt-1 text-sm leading-6 text-muted">{state.quest.copy}</p>
      <p className="mt-2 text-sm">
        {state.done ? (
          <span className="font-semibold text-gold">
            ✓ Complete · +{state.quest.xp} XP earned
          </span>
        ) : (
          <span className="text-muted">
            {Math.min(state.progress, state.goal)} of {state.goal} ·{" "}
            {state.quest.xp} XP
          </span>
        )}
      </p>
    </div>
  );
}
