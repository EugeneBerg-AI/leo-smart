"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

// Нижня навігація за макетом. У R1 — лише три екрани (розд. 10 v1.3.1):
// «Голос» (R6), «Написати» (R2) і «Цифри» (R7) приховані повністю, без заглушок.

type Tab = { href: "/" | "/clients" | "/calendar"; key: "today" | "clients" | "calendar"; icon: ReactNode };

const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const TABS: Tab[] = [
  {
    href: "/",
    key: "today",
    icon: (
      <svg {...iconProps}>
        <path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/clients",
    key: "clients",
    icon: (
      <svg {...iconProps}>
        <circle cx="9" cy="8" r="4" />
        <path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 4.1a4 4 0 0 1 0 7.8M22 21v-1a6 6 0 0 0-4-5.7" />
      </svg>
    ),
  },
  {
    href: "/calendar",
    key: "calendar",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
];

// Активна вкладка залежить від адреси (usePathname). На динамічних маршрутах (/clients/[id])
// Next 16 вимагає читати її всередині <Suspense> — тому макет показує BottomNavView без підсвітки
// як fallback (меню з'являється одразу), а BottomNav підставляє активну вкладку.
export function BottomNav() {
  const pathname = usePathname(); // без мови: "/", "/clients" …
  return <BottomNavView pathname={pathname} />;
}

export function BottomNavView({ pathname }: { pathname: string | null }) {
  const t = useTranslations("Nav");

  return (
    <nav
      aria-label={t("label")}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-[76px] max-w-md items-center justify-around px-1.5">
        {TABS.map((tab) => {
          const active =
            pathname !== null && (tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href));
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-[72px] flex-col items-center gap-[3px] py-1.5 text-[11px] ${
                  active ? "font-bold text-accent" : "font-semibold text-muted"
                }`}
              >
                {tab.icon}
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
