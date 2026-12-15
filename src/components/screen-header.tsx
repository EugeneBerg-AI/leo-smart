import type { ReactNode } from "react";

// Шапка екрана за макетом: мале «LEO LUXE» + великий заголовок, праворуч — дія (необов'язково).
// Верхній відступ враховує «чубчик» iPhone у повноекранному режимі.
export function ScreenHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-5 pb-3 pt-[max(24px,calc(env(safe-area-inset-top)+12px))]">
      <div className="min-w-0">
        <div className="text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">Leo Luxe</div>
        <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.02em]">{title}</h1>
      </div>
      {action}
    </header>
  );
}

// Порожній стан у стилі макета (біла картка по центру)
export function EmptyCard({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl bg-white p-6 text-center">
      <span className="text-base font-bold">{title}</span>
      {text && <span className="text-[13px] text-muted">{text}</span>}
    </div>
  );
}

// Перша літера — велика («вівторок, 15 грудня» → «Вівторок, 15 грудня»)
export function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// Шапка внутрішнього екрана за макетом «Картка клієнтки»: біла квадратна кнопка «Назад» + підпис.
// back — <BackLink> з явною адресою (надійніше за history.back() у PWA, відкритій з посилання).
export function BackHeader({ back, title, action }: { back: ReactNode; title: string; action?: ReactNode }) {
  return (
    <header className="flex items-center gap-3 px-5 pb-2 pt-[max(24px,calc(env(safe-area-inset-top)+12px))]">
      {back}
      <span className="flex-1 text-[15px] font-bold text-muted">{title}</span>
      {action}
    </header>
  );
}
