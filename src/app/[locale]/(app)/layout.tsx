import { Suspense, type ReactNode } from "react";
import { getStaff } from "@/lib/auth";
import { BottomNav, BottomNavView } from "@/components/bottom-nav";

// Макет захищеної частини застосунку (група (app) не змінює адреси: /pl, /pl/clients …).
// Перевірка входу читає cookies, тому з Cache Components вона мусить бути всередині <Suspense>.
// Нижній відступ = висота навігації (76px) + нижня смужка iPhone.

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col pb-[calc(76px+env(safe-area-inset-bottom))]">
      <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
        <StaffGate>{children}</StaffGate>
      </Suspense>
      <Suspense fallback={<BottomNavView pathname={null} />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}

async function StaffGate({ children }: { children: ReactNode }) {
  await getStaff(); // без входу / без профілю — перенаправить і далі не піде
  return <>{children}</>;
}
