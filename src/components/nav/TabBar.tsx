"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home" },
  { href: "/library", label: "Library" },
  { href: "/log", label: "Log" },
  { href: "/profile", label: "Sheet" },
  { href: "/settings", label: "Settings" },
];

export default function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-md justify-around">
        {TABS.map((tab) => {
          const active =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center gap-0.5 px-4 py-2.5 text-xs ${
                active ? "font-semibold text-gold" : "text-muted"
              }`}
            >
              <span aria-hidden className="text-base leading-none">
                {tab.href === "/" && "⌂"}
                {tab.href === "/library" && "▤"}
                {tab.href === "/log" && "✎"}
                {tab.href === "/profile" && "♪"}
              </span>
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
