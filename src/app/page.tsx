"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import EnterButton from "@/components/landing/EnterButton";
import Lobby from "@/components/home/Lobby";
import { QUIZ_RESULT_KEY } from "@/lib/player";

function Door() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-16 pt-16">
      <div className="text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
          Bookquests
        </p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight text-ink">
          Every reader has a class. Come find yours.
        </h1>
        <p className="mt-4 text-lg leading-8 text-muted">
          Bookquests is a reading tracker that treats your taste like a
          character sheet. A short quiz names you to one of six classes, and
          every book you finish keeps that card honest.
        </p>
      </div>

      <div className="mt-8 space-y-3">
        <Feature title="The naming quiz">
          About three minutes, and no account needed. The library watches
          which shelves pull at you, then names you a class to grow from.
        </Feature>
        <Feature title="Ranks that follow your reading">
          Log finishes, set-downs, and reading sessions. Earn experience,
          climb ranks in each genre, and watch your card drift as your
          taste does.
        </Feature>
        <Feature title="The front desk">
          Tell it what you're in the mood for, including how dark and how
          long, and it picks a book from a curated shelf, with its reasons
          shown.
        </Feature>
        <Feature title="Your library, on every device">
          Create a free account and your card, stack, and history follow
          you anywhere you sign in.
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
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 text-left">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-muted">{children}</p>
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
