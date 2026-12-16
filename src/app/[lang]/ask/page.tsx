import { Suspense } from "react";
import type { Metadata } from "next";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { requireMember } from "@/lib/auth";
import { AGE_BANDS, getReferenceData, localName } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AskForm } from "./ask-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/ask">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.ask.pageTitle };
}

export default async function AskPage({ params }: PageProps<"/[lang]/ask">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.ask.pageTitle}</h1>
      <p className="mt-2 text-ink-soft">{t.ask.intro}</p>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <AskBody lang={lang} t={t} />
      </Suspense>
    </div>
  );
}

async function AskBody({ lang, t }: { lang: string; t: Messages }) {
  const user = await requireMember(lang, `/${lang}/ask`);
  const supabase = await createSupabaseServerClient();
  const [{ categories, localities }, { data: profile }] = await Promise.all([
    getReferenceData(),
    supabase.from("profiles").select("locality_id").eq("id", user.id).single(),
  ]);
  const a = t.ask;
  return (
    <div className="card mt-6 p-5 sm:p-6">
      <AskForm
        lang={lang}
        copy={{ ...a, errorTitle: t.common.errorSummaryTitle, optional: t.give.optional }}
        categories={categories.filter((c) => c.pathway !== "REFERRAL_ONLY").map((c) => ({ value: String(c.id), label: localName(c, lang), pathway: c.pathway }))}
        forWhom={(["self", "child", "parent", "other_family", "someone_else"] as const).map((k) => ({ value: k, label: a.for[k] }))}
        ages={AGE_BANDS.map((x) => ({ value: x, label: t.age[x] }))}
        localities={localities.map((l) => ({ value: String(l.id), label: localName(l, lang) }))}
        urgency={(["when_possible", "within_a_month", "urgent"] as const).map((k) => ({ value: k, label: a.urgencyOptions[k] }))}
        terms={(["short", "long", "not_sure"] as const).map((k) => ({ value: k, label: a.termOptions[k] }))}
        defaultLocality={profile?.locality_id ? String(profile.locality_id) : undefined}
      />
    </div>
  );
}
