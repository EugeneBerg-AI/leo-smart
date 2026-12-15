import { Suspense } from "react";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { InquiryCard, type InquiryView } from "@/components/inquiry-card";
import { NewInquiry } from "@/components/new-inquiry";
import { AppointmentHistory } from "@/components/appointment-history";
import { getClientHistory } from "@/lib/appointment-history";
import { getStaff } from "@/lib/auth";
import { initials } from "@/lib/inquiry";
import { getServiceOptions } from "@/lib/services";
import { createClient } from "@/lib/supabase/server";
import { displayPhone } from "@/lib/contacts";

// Картка клієнтки за макетом (екран «Картка клієнтки»):
//   шапка (ініціали, ім'я, мова, звідки прийшла) → кнопки зв'язку → «Наступний крок»
//   → звернення (статус, причина втрати, наступна дія) → нотатка.
//   → «Історія» записів зі змінами «було → стало» (R1.3).
// Не в R1: «Підготувати повідомлення» (R2), злиття й фото (R4).

type Params = Promise<{ id: string; locale: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TZ = "Europe/Warsaw";

// ?add=inquiry — прийшли з «Сьогодні» → «+ Звернення»: форма нового звернення вже відкрита.
export default function ClientPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const t = useTranslations("ClientCard");
  return (
    <Suspense fallback={<div aria-busy="true" aria-label={t("title")} className="h-96" />}>
      <ClientCard params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClientCard({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await getStaff();
  const { id } = await params;
  const addInquiry = (await searchParams).add === "inquiry";
  if (!UUID.test(id)) notFound();

  const locale = await getLocale();
  const supabase = await createClient();
  const [{ data: client, error }, services, history] = await Promise.all([
    supabase
      .from("clients")
      .select(
        `id, first_name, last_name, preferred_language, note,
         client_channels(channel_type, value_normalized, value_display, is_primary),
         inquiries(id, status, source, created_at, message, lost_reason, next_action_at, next_action_note,
                   services(name_pl, name_uk, name_ru))`,
      )
      .eq("id", id)
      .order("created_at", { referencedTable: "inquiries", ascending: false })
      .maybeSingle(),
    getServiceOptions(locale),
    getClientHistory(id),
  ]);
  if (error) {
    console.error("client card query failed", error.code);
    throw new Error("Client lookup failed");
  }
  if (!client) notFound();

  const t = await getTranslations("ClientCard");
  const tInquiry = await getTranslations("Inquiry");
  const tLang = await getTranslations("Lang");

  const dayMonth = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", timeZone: TZ });
  const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }); // YYYY-MM-DD
  const longDay = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", timeZone: TZ });
  const today = isoDay.format(new Date());

  const inquiries: InquiryView[] = client.inquiries.map((i) => ({
    id: i.id,
    status: i.status,
    source: i.source,
    createdLabel: dayMonth.format(new Date(i.created_at)),
    serviceName: i.services
      ? locale === "uk" ? i.services.name_uk : locale === "ru" ? i.services.name_ru : i.services.name_pl
      : null,
    message: i.message,
    lostReason: i.lost_reason,
    nextActionDate: i.next_action_at ? isoDay.format(new Date(i.next_action_at)) : null,
    nextActionNote: i.next_action_note,
  }));

  // Звідки прийшла — джерело ПЕРШОГО звернення (список відсортовано від нових)
  const firstSource = client.inquiries.at(-1)?.source;

  // «Наступний крок» — найближча наступна дія серед звернень (база очищає її для lost/closed)
  const next = client.inquiries
    .filter((i) => i.next_action_at)
    .sort((a, b) => (a.next_action_at ?? "").localeCompare(b.next_action_at ?? ""))[0];
  const nextDay = next?.next_action_at ? isoDay.format(new Date(next.next_action_at)) : null;

  // Кнопки зв'язку — лише ті контакти, що є (основний кожного типу)
  const primary = (type: string) =>
    client.client_channels
      .filter((c) => c.channel_type === type)
      .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))[0];
  const phone = primary("phone");
  const instagram = primary("instagram_profile_url");
  const facebook = primary("facebook_profile_url");
  const contactButtons = [
    phone && { key: "phone", href: `tel:${phone.value_normalized}`, label: t("call") },
    instagram && { key: "instagram", href: instagram.value_normalized, label: "Instagram" },
    facebook && { key: "facebook", href: facebook.value_normalized, label: "Facebook" },
  ].filter((b): b is { key: string; href: string; label: string } => Boolean(b));

  return (
    <>
      <BackHeader
        back={<BackLink href="/clients" label={t("back")} />}
        title={t("title")}
        action={
          <Link href={`/clients/${client.id}/edit`} className="flex h-11 items-center px-2 text-sm font-bold text-accent">
            {t("edit")}
          </Link>
        }
      />
      <main className="flex flex-col gap-3.5 px-5 pb-6 pt-2">
        {/* Шапка */}
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xl font-extrabold text-accent"
          >
            {initials(client.first_name, client.last_name)}
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h1 className="text-[22px] font-extrabold tracking-[-0.01em] break-words">
              {client.first_name} {client.last_name}
            </h1>
            {(client.preferred_language || firstSource) && (
              <div className="flex flex-wrap gap-1.5">
                {client.preferred_language && (
                  <span className="rounded-lg bg-info-soft px-2 py-0.5 text-xs font-bold text-info">
                    {tLang(client.preferred_language)}
                  </span>
                )}
                {firstSource && (
                  <span className="rounded-lg bg-chip px-2 py-0.5 text-xs font-bold text-muted">
                    {tInquiry(`source.${firstSource}`)}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Зв'язок */}
        {contactButtons.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {contactButtons.map((b) => (
              <a
                key={b.key}
                href={b.href}
                {...(b.key === "phone" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                className="flex h-11 items-center justify-center rounded-xl border border-line bg-white text-[13px] font-bold"
              >
                {b.label}
              </a>
            ))}
          </div>
        )}
        {phone && (
          <span className="-mt-1.5 text-[13px] text-muted">
            {displayPhone(phone.value_normalized, phone.value_display)}
          </span>
        )}

        {/* Наступний крок */}
        {next && nextDay && (
          <div className="flex flex-col gap-2.5 rounded-2xl bg-ink p-4 text-white">
            <span className="text-xs font-bold uppercase tracking-[0.05em] text-ink-soft">{t("nextStep")}</span>
            <span className="text-base font-bold leading-snug">
              {next.next_action_note || t("nextStepDefault")}
            </span>
            <span className={`text-sm font-semibold ${nextDay < today ? "text-accent-soft" : "text-ink-soft"}`}>
              {nextDay < today
                ? t("overdue", { date: longDay.format(new Date(next.next_action_at!)) })
                : nextDay === today
                  ? t("today")
                  : longDay.format(new Date(next.next_action_at!))}
            </span>
          </div>
        )}

        {/* Новий запис для цієї клієнтки (R1.3) */}
        <Link
          href={{ pathname: "/appointments/new", query: { client: client.id } }}
          className="flex h-11 items-center justify-center rounded-xl bg-accent text-sm font-bold text-white"
        >
          + {t("newAppointment")}
        </Link>

        {/* Звернення */}
        <h2 className="mt-1 text-[17px] font-extrabold">{t("inquiries")}</h2>
        {inquiries.length === 0 && <span className="text-sm text-muted">{t("noInquiries")}</span>}
        {inquiries.map((inquiry) => (
          <InquiryCard key={inquiry.id} inquiry={inquiry} />
        ))}
        {/* key: інакше Next 16 збереже стан форми між переходами на той самий маршрут */}
        <NewInquiry key={addInquiry ? "open" : "closed"} clientId={client.id} services={services} initialOpen={addInquiry} />

        {/* Історія записів (макет: блок «Історія») */}
        {history.length > 0 && (
          <>
            <h2 className="mt-1 text-[17px] font-extrabold">{t("history")}</h2>
            <AppointmentHistory entries={history} />
          </>
        )}

        {/* Нотатка */}
        {client.note && (
          <div className="flex flex-col gap-1 rounded-2xl bg-white px-4 py-3.5">
            <span className="text-xs font-bold uppercase tracking-[0.05em] text-muted">{t("note")}</span>
            <span className="whitespace-pre-line text-sm leading-relaxed">{client.note}</span>
          </div>
        )}
      </main>
    </>
  );
}
