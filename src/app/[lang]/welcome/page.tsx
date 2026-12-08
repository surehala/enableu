import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { localeNames, locales } from "@/i18n/config";
import { getMessages } from "@/i18n/dictionaries";
import { hasProfile, requireUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { terms } from "@/content/legal";
import { LegalSections } from "@/components/legal-page";
import { WelcomeForm } from "./welcome-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/welcome">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.welcome.title };
}

export default async function WelcomePage({ params, searchParams }: PageProps<"/[lang]/welcome">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-3xl font-bold">{t.welcome.title}</h1>
      <p className="mt-3 text-lg">{t.welcome.intro}</p>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <WelcomeBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WelcomeBody({ lang, searchParams }: { lang: string; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = await getMessages(lang);
  const user = await requireUser(lang);
  const next = safeNext((await searchParams).next, lang);
  if (await hasProfile(user.id)) redirect(next);

  const supabase = await createSupabaseServerClient();
  const { data: rows } = await supabase
    .from("localities").select("id, name_en, name_kn, name_hi").eq("active", true).order("name_en");
  const nameKey = `name_${lang}` as "name_en" | "name_kn" | "name_hi";
  const localities = (rows ?? []).map((r) => ({ id: r.id as number, name: (r[nameKey] as string | null) ?? r.name_en }));

  return (
    <div className="card mt-6 p-5 sm:p-6">
      <WelcomeForm
        lang={lang}
        next={next}
        localities={localities}
        languages={locales.map((code) => ({ code, name: localeNames[code] }))}
        fullTerms={<LegalSections sections={terms} headingLevel={3} idPrefix="t-" />}
        copy={{
          nameLabel: t.welcome.nameLabel, nameHint: t.welcome.nameHint,
          localityLabel: t.welcome.localityLabel, localityHint: t.welcome.localityHint, localityPlaceholder: t.welcome.localityPlaceholder,
          languageLabel: t.welcome.languageLabel, participationLegend: t.welcome.participationLegend,
          roles: {
            giver: t.welcome.roleGiver, seeker: t.welcome.roleSeeker, caregiver: t.welcome.roleCaregiver,
            volunteer: t.welcome.roleVolunteer, professional: t.welcome.roleProfessional,
          },
          termsLabel: t.welcome.termsLabel, riskLabel: t.welcome.riskLabel, keyPointsTitle: t.welcome.keyPointsTitle,
          keyPoints: [t.welcome.keyPoint1, t.welcome.keyPoint2, t.welcome.keyPoint3, t.welcome.keyPoint4, t.welcome.keyPoint5, t.welcome.keyPoint6],
          fullTerms: t.welcome.fullTerms, updatesLabel: t.welcome.updatesLabel,
          readLegal: t.welcome.readLegal, termsLink: t.welcome.termsLink, privacyLink: t.welcome.privacyLink, opensNewTab: t.common.opensNewTab,
          transactionalNote: t.welcome.transactionalNote, submit: t.welcome.submit, saving: t.welcome.saving,
          errorTitle: t.common.errorSummaryTitle,
        }}
      />
    </div>
  );
}
