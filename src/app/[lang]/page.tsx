import { Suspense } from "react";
import Link from "next/link";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getMessages(lang);

  return (
    <>
      <section aria-labelledby="hero-title" className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
        <h1 id="hero-title" className="max-w-2xl text-3xl font-bold leading-tight break-words hyphens-auto sm:text-5xl">
          {t.home.heroTitle}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">{t.home.heroBody}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {/* Destinations arrive in M1/M2; links are real so keyboard and screen reader order is final. */}
          <Link
            href={`/${lang}/explore`}
            className="inline-flex min-h-12 items-center justify-center rounded-control bg-primary px-6 font-semibold text-white hover:bg-primary-strong"
          >
            {t.home.ctaFind}
          </Link>
          <Link
            href={`/${lang}/share`}
            className="inline-flex min-h-12 items-center justify-center rounded-control border-2 border-primary px-6 font-semibold text-primary hover:bg-raised"
          >
            {t.home.ctaShare}
          </Link>
        </div>
        <p className="mt-6 text-ink-soft">
          <Link href={`/${lang}/join`} className="font-semibold text-primary underline underline-offset-4">
            {t.home.ctaJoin}
          </Link>{" "}
          · {t.home.trustLine}
        </p>
      </section>

      <section aria-labelledby="how-title" className="bg-raised">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <h2 id="how-title" className="text-2xl font-bold">{t.home.howTitle}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[t.home.howStep1, t.home.howStep2, t.home.howStep3, t.home.howStep4].map((step, i) => (
              <li key={i} className="rounded-card border border-line-soft bg-surface p-5">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-sun font-bold text-ink">
                  {i + 1}
                </span>
                <p className="mt-3">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="impact-title" className="mx-auto max-w-5xl px-4 py-12">
        <h2 id="impact-title" className="text-2xl font-bold">{t.home.impactTitle}</h2>
        <Suspense fallback={<p className="mt-4 text-ink-soft">…</p>}>
          <Impact t={t} />
        </Suspense>
      </section>

      <section aria-labelledby="safety-title" className="bg-raised">
        <div className="mx-auto max-w-5xl px-4 py-12">
          <h2 id="safety-title" className="text-2xl font-bold">{t.home.safetyTitle}</h2>
          <p className="mt-4 max-w-3xl">{t.home.safetyBody}</p>
          <p className="mt-4 max-w-3xl rounded-card border-l-4 border-amber bg-sun-soft p-4 font-semibold">
            {t.home.neverPay}
          </p>
        </div>
      </section>
    </>
  );
}

// Real numbers only. Before there is activity, or if the database is not
// reachable, show an honest invitation instead of placeholder figures.
async function Impact({ t }: { t: Messages }) {
  const client = createSupabasePublicClient();
  const { data } = client ? await client.rpc("get_public_impact").single<{
    community_members: number; items_shared: number; people_helped: number;
  }>() : { data: null };

  if (!data || data.items_shared === 0) {
    return <p className="mt-4 text-lg">{t.home.impactEmpty}</p>;
  }
  return (
    <>
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        <li className="rounded-card bg-raised p-5 text-lg font-semibold">{format(t.home.impactMembers, { count: data.community_members })}</li>
        <li className="rounded-card bg-raised p-5 text-lg font-semibold">{format(t.home.impactItems, { count: data.items_shared })}</li>
        <li className="rounded-card bg-raised p-5 text-lg font-semibold">{format(t.home.impactPeople, { count: data.people_helped })}</li>
      </ul>
      <p className="mt-3 text-sm text-ink-soft">{t.home.impactNote}</p>
    </>
  );
}
