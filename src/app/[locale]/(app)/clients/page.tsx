import { useTranslations } from "next-intl";
import { ScreenHeader, EmptyCard } from "@/components/screen-header";

// «Клієнтки». У R1.1 — каркас екрана. Список, пошук, фільтри й картка — у R1.2.
export default function ClientsPage() {
  const t = useTranslations("Clients");

  return (
    <>
      <ScreenHeader title={t("title")} />
      <main className="px-5 pb-4 pt-1">
        <EmptyCard title={t("emptyTitle")} />
      </main>
    </>
  );
}
