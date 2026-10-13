"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import EnterButton from "@/components/landing/EnterButton";
import Lobby from "@/components/home/Lobby";
import { QUIZ_RESULT_KEY } from "@/lib/player";
import { FAMILY_TINTS } from "@/data/classes";

function Door() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-16 pt-16">
      <div className="text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          Bookquests
        </p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight text-ink">
          Every reader has a type, come find yours!
        </h1>
        <p className="mt-4 text-lg leading-8 text-muted">
          Bookquests is a reading tracker that treats your taste like a
          character sheet. A short quiz names you to one of six classes, and
          every book you finish keeps that card honest.
        </p>
      </div>

      <div className="mt-8 space-y-5">
        <Feature
          tint={FAMILY_TINTS.dreamer}
          title="Reading personality quiz"
        >
          About three minutes, and no account needed. Six classes, one of
          them yours.
        </Feature>
        <Feature tint={FAMILY_TINTS.sage} title="Level up as you read">
          Log books and sessions to earn experience, ranks, and progress
          across every genre.
        </Feature>
        <Feature
          tint={FAMILY_TINTS.heartweaver}
          title="Curated suggestions"
        >
          Based on your personality. Tell the front desk your mood, and it
          picks from curated shelves.
        </Feature>
        <Feature tint={FAMILY_TINTS.cultivator} title="Your library on every device">
          Create a free account and your shelves follow you anywhere.
        </Feature>
      </div>

      <div className="mt-10 flex flex-col items-center gap-4">
        <EnterButton />
        <Link
          href="/auth"
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          Already named? Sign in
        </Link>
      </div>
    </main>
  );
}

function Feature({
  tint,
  title,
  children,
}: {
  tint: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden
        className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full border border-line"
        style={{ backgroundColor: tint }}
      />
      <div>
        <h2 className="font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-sm leading-6 text-muted">{children}</p>
      </div>
    </div>
  );
}

export default function Home() {
  const [named, setNamed] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setNamed(Boolean(window.localStorage.getItem(QUIZ_RESULT_KEY)));
    } catch {
      setNamed(false);
    }
  }, []);

  if (named === null) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <p className="text-lg text-muted">Opening the library.</p>
      </main>
    );
  }

  return named ? <Lobby /> : <Door />;
}
