import { useTranslations } from "next-intl";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { ClientPicker } from "@/components/client-picker";

// «+ Звернення» з екрана «Сьогодні». Звернення завжди належить клієнтці, тому спершу — хто:
//   * знайома клієнтка → пошук → її картка з уже відкритою формою «Нове звернення» (?add=inquiry);
//   * нова → «Нова клієнтка» (форма одразу створює й перше звернення).
// Доступ перевіряє макет (app) і Server Action пошуку; сторінка сама даних не читає.
export default function NewInquiryPage() {
  const t = useTranslations("NewInquiryPage");
  return (
    <>
      <BackHeader back={<BackLink href="/" label={t("back")} />} title={t("title")} />
      <main className="flex flex-col gap-3 px-5 pb-6 pt-2">
        <p className="text-[15px] text-muted">{t("hint")}</p>
        <ClientPicker />
      </main>
    </>
  );
}
