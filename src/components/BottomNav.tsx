"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const ITEMS = [
  { href: "/", label: "Today", icon: HomeIcon },
  { href: "/plan", label: "Plan", icon: CalendarIcon },
  // Blocks is top-level rather than buried under Plan → "Browse all". It's
  // the catalogue you browse to decide what to train toward, which is a
  // different job from managing the week you're already in.
  { href: "/plans", label: "Blocks", icon: StackIcon },
  { href: "/history", label: "History", icon: ChartIcon },
  { href: "/profile", label: "Profile", icon: UserIcon },
];

export default function BottomNav() {
  const pathname = usePathname();

  // Hide on the onboarding flow — a full-screen wizard shouldn't have a
  // "jump to Profile" trap door distracting from the one task at hand.
  if (pathname.startsWith("/onboarding")) return null;

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-bg/95 backdrop-blur-xl border-t border-border-strong/40 safe-bottom z-40">
      <div className="max-w-3xl mx-auto grid grid-cols-5">
        {ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : item.href === "/plan"
                // Guard the prefix: "/plans" starts with "/plan", so a bare
                // startsWith would light both tabs at once.
                ? pathname === "/plan"
                : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            // Active state was a hairline-thin icon plus a 4px dot floating
            // above it — easy to miss and visually unrelated to the item.
            // Now the icon fills in and the whole label goes solid, which is
            // what every tab bar worth copying does.
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "relative flex flex-col items-center justify-center gap-1.5 py-2.5",
                "transition-[color,transform] duration-150 active:scale-[0.92]",
                active ? "text-text" : "text-text-dim hover:text-text-muted"
              )}
            >
              <Icon className="w-[22px] h-[22px]" active={active} />
              <span
                className={clsx(
                  "text-[10px] tracking-[0.06em]",
                  active ? "font-bold" : "font-medium"
                )}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// Icons are drawn as solid shapes when active and strokes when not — the
// standard tab-bar pair. Previously only the stroke width changed, from 1.5
// to 2, which at 22px is nearly invisible.
type IconProps = { className?: string; active?: boolean };

function HomeIcon({ className, active }: IconProps) {
  // Was a chevron sitting on a box that didn't read as a house at all.
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M11.3 3.3a1 1 0 011.4 0l8 7.4a1 1 0 01.3.8V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-8.5a1 1 0 01.3-.8z"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={active ? 0 : 1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChartIcon({ className, active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {active ? (
        <g fill="currentColor">
          <rect x="3" y="13" width="4.5" height="8" rx="1.2" />
          <rect x="9.75" y="8" width="4.5" height="13" rx="1.2" />
          <rect x="16.5" y="4" width="4.5" height="17" rx="1.2" />
        </g>
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          <rect x="3" y="13" width="4.5" height="8" rx="1.2" />
          <rect x="9.75" y="8" width="4.5" height="13" rx="1.2" />
          <rect x="16.5" y="4" width="4.5" height="17" rx="1.2" />
        </g>
      )}
    </svg>
  );
}

function CalendarIcon({ className, active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect
        x="3"
        y="5"
        width="18"
        height="16"
        rx="3"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={active ? 0 : 1.6}
      />
      <path
        d="M8 3v4M16 3v4M3 10h18"
        fill="none"
        stroke={active ? "var(--bg)" : "currentColor"}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StackIcon({ className, active }: IconProps) {
  // Three equal lines read as a hamburger menu, not as a stack of blocks.
  // Layered plates say "a library of programmes".
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      >
        <path d="M12 3l9 4.5-9 4.5-9-4.5z" />
        <path d="M3 12.5l9 4.5 9-4.5" fill="none" />
        <path d="M3 17l9 4.5 9-4.5" fill="none" />
      </g>
    </svg>
  );
}

function UserIcon({ className, active }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={active ? 0 : 1.6}
        strokeLinecap="round"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20.5C4 16.5 7.6 14 12 14s8 2.5 8 6.5a.9.9 0 01-.9.5H4.9a.9.9 0 01-.9-.5z" />
      </g>
    </svg>
  );
}
