import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BackHeader } from "@/components/screen-header";
import { BackLink } from "@/components/back-link";
import { ClientForm, type ClientFormValues } from "@/components/client-form";
import { getStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { displayPhone } from "@/lib/contacts";

// Редагування клієнтки: ім'я, основні контакти, мова, нотатка.
// Звернення редагуються в картці клієнтки, не тут.

type Params = Promise<{ id: string; locale: string }>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditClientPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-96" />}>
      <EditClient params={params} />
    </Suspense>
  );
}

async function EditClient({ params }: { params: Params }) {
  await getStaff();
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: client, error }, t] = await Promise.all([
    supabase
      .from("clients")
      .select("id, first_name, last_name, preferred_language, note, client_channels(channel_type, value_normalized, value_display, is_primary)")
      .eq("id", id)
      .maybeSingle(),
    getTranslations("ClientForm"),
  ]);

  if (error) {
    console.error("EditClient: client read failed", error.code);
    throw new Error("Client lookup failed");
  }
  if (!client) notFound();

  // У форму — основний (або перший) контакт кожного типу
  const primary = (type: string) => {
    const list = client.client_channels.filter((c) => c.channel_type === type);
    const ch = list.find((c) => c.is_primary) ?? list[0];
    if (!ch) return "";
    return type === "phone" ? displayPhone(ch.value_normalized, ch.value_display) : ch.value_display;
  };

  const initial: ClientFormValues = {
    firstName: client.first_name,
    lastName: client.last_name ?? "",
    phone: primary("phone"),
    instagram: primary("instagram_profile_url"),
    facebook: primary("facebook_profile_url"),
    language: client.preferred_language ?? "",
    note: client.note ?? "",
  };

  return (
    <>
      <BackHeader back={<BackLink href={`/clients/${client.id}`} label={t("back")} />} title={t("editTitle")} />
      <main className="px-5 pb-6 pt-2">
        <ClientForm clientId={client.id} initial={initial} />
      </main>
    </>
  );
}
