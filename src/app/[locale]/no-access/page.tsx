import { useLocale, useTranslations } from "next-intl";
import { signOut } from "@/lib/auth-actions";

// Користувач увійшов у Supabase Auth, але не має рядка в profiles.
// Даних він однаково не побачить (RLS), тут — пояснення й кнопка виходу.
export default function NoAccessPage() {
  const t = useTranslations("NoAccess");
  const locale = useLocale();

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-10">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
        <h1 className="text-[22px] font-extrabold">{t("title")}</h1>
        <p className="text-[15px] text-muted">{t("text")}</p>
        <form action={signOut}>
          <input type="hidden" name="locale" value={locale} />
          <button type="submit" className="h-12 w-full rounded-xl bg-ink font-bold text-white">
            {t("signOut")}
          </button>
        </form>
      </div>
    </main>
  );
}
