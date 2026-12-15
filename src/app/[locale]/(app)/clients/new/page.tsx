import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { getLocale } from "next-intl/server";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { ClientForm } from "@/components/client-form";
import { getStaff } from "@/lib/auth";
import { getServiceOptions } from "@/lib/services";

// «Нова клієнтка»: клієнтка + контакти + (якщо вибрано джерело) перше звернення — одним збереженням.
export default function NewClientPage() {
  const t = useTranslations("ClientForm");

  return (
    <>
      <BackHeader back={<BackLink href="/clients" label={t("back")} />} title={t("newTitle")} />
      <main className="px-5 pb-6 pt-2">
        <Suspense fallback={<div aria-busy="true" className="h-96" />}>
          <NewClientForm />
        </Suspense>
      </main>
    </>
  );
}

async function NewClientForm() {
  await getStaff();
  const services = await getServiceOptions(await getLocale());
  return <ClientForm services={services} />;
}
