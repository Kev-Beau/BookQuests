"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import EnterButton from "@/components/landing/EnterButton";
import Lobby from "@/components/home/Lobby";
import { QUIZ_RESULT_KEY } from "@/lib/player";

function Door() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-32 text-center">
      <p className="font-display text-sm font-semibold uppercase tracking-[0.3em] text-gold">
        Bookquests
      </p>
      <h1 className="max-w-md font-display text-5xl font-semibold leading-tight text-ink">
        The library is being built.
      </h1>
      <p className="max-w-md text-lg leading-8 text-muted">
        The shelves are being stocked and the naming ceremony is nearly ready.
        Come in and wander while the paint dries.
      </p>
      <EnterButton />
      <div className="flex items-center gap-4 text-sm">
        <Link href="/library" className="text-muted underline-offset-4 hover:underline">
          Library
        </Link>
        <span className="text-line" aria-hidden>
          ·
        </span>
        <Link href="/log" className="text-muted underline-offset-4 hover:underline">
          Log a book
        </Link>
      </div>
    </main>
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
