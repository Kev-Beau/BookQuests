"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { QuizResult } from "@/lib/scoring";

const STORAGE_KEY = "bookquests.quiz.v1";

export default function EnterButton() {
  const [named, setNamed] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setNamed(Boolean(JSON.parse(raw)));
    } catch {
      setNamed(false);
    }
  }, []);

  return named ? (
    <Link href="/profile" className="btn-primary mt-4">
      Return to your sheet
    </Link>
  ) : (
    <Link href="/quiz" className="btn-primary mt-4">
      Enter the library
    </Link>
  );
}
