import { useTranslations } from "next-intl";
import { LoginForm } from "./login-form";

// Сторінка входу — єдина сторінка застосунку, доступна без входу.
export default function LoginPage() {
  const t = useTranslations("Login");

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-10 pt-[max(2.5rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
        <div>
          <div className="text-[13px] font-semibold uppercase tracking-[0.04em] text-muted">
            Leo Luxe
          </div>
          <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.02em]">{t("title")}</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
