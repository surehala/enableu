import { Suspense } from "react";
import type { Metadata } from "next";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { requireMember } from "@/lib/auth";
import { AGE_BANDS, CONDITIONS, getReferenceData, localName } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GiveForm } from "./give-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/give">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.give.title };
}

export default async function GivePage({ params }: PageProps<"/[lang]/give">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.give.title}</h1>
      <p className="mt-2 text-ink-soft">{t.give.intro}</p>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <GiveBody lang={lang} t={t} />
      </Suspense>
    </div>
  );
}

async function GiveBody({ lang, t }: { lang: string; t: Messages }) {
  const user = await requireMember(lang, `/${lang}/give`);
  const supabase = await createSupabaseServerClient();
  const [{ categories, localities }, { data: profile }] = await Promise.all([
    getReferenceData(),
    supabase.from("profiles").select("locality_id").eq("id", user.id).single(),
  ]);
  const g = t.give;
  return (
    <div className="card mt-6 p-5 sm:p-6">
      <GiveForm
        lang={lang}
        copy={{ ...g, errorTitle: t.common.errorSummaryTitle, photos: g.photo }}
        categories={categories.map((c) => ({ value: String(c.id), label: localName(c, lang), pathway: c.pathway }))}
        conditions={CONDITIONS.map((c) => ({ value: c, label: t.condition[c] }))}
        ages={AGE_BANDS.map((a) => ({ value: a, label: t.age[a] }))}
        localities={localities.map((l) => ({ value: String(l.id), label: localName(l, lang) }))}
        places={(["donor_home", "public_place", "partner_centre"] as const).map((p) => ({ value: p, label: t.places[p] }))}
        defaultLocality={profile?.locality_id ? String(profile.locality_id) : undefined}
      />
    </div>
  );
}
