import { Link } from "@/i18n/navigation";
import type { HistoryEntry } from "@/lib/appointment-history";

// Блок «Історія» за макетом картки клієнтки: біла картка, рядки «дата | послуга · ціна / статус».
// Під рядком — зміни «було → стало» (перенесення, скасування з причиною, «не прийшла»).
// Дотик на рядок — екран запису.

const statusTone: Record<HistoryEntry["status"], string> = {
  scheduled: "text-info",
  completed: "text-muted",
  no_show: "text-accent",
  cancelled: "text-accent",
};

export function AppointmentHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ul className="flex flex-col rounded-2xl bg-white px-4">
      {entries.map((e, i) => (
        <li key={e.id} className={i > 0 ? "border-t border-chip" : undefined}>
          <Link href={`/appointments/${e.id}`} className="flex gap-3 py-3">
            <span className="w-12 shrink-0 text-[13px] font-bold text-muted">{e.dateLabel}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={`text-sm font-bold ${e.status === "cancelled" ? "text-muted line-through" : ""}`}>{e.title}</span>
              <span className={`text-[13px] ${statusTone[e.status]}`}>{e.subtitle}</span>
              {e.changes.map((line, j) => (
                <span key={j} className="text-[13px] text-muted">
                  {line}
                </span>
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
