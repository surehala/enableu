import { Suspense } from "react";
import Link from "next/link";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { getPublicImpact } from "@/lib/public-data";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getMessages(lang);

  return (
    <>
      <section aria-labelledby="hero-title" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
        <h1 id="hero-title" className="max-w-3xl text-4xl font-bold leading-[1.15] break-words hyphens-auto sm:text-6xl">
          {t.home.heroTitle}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft sm:text-xl">{t.home.heroBody}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          {/* Destinations arrive in M1/M2; links are real so keyboard and screen reader order is final. */}
          <Link
            href={`/${lang}/explore`}
            className="btn"
          >
            {t.home.ctaFind}
          </Link>
          <Link
            href={`/${lang}/share`}
            className="btn-outline"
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

      <section aria-labelledby="how-title" className="bg-ceramic">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="how-title" className="text-2xl font-bold text-brand sm:text-3xl">{t.home.howTitle}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[t.home.howStep1, t.home.howStep2, t.home.howStep3, t.home.howStep4].map((step, i) => (
              <li key={i} className="card p-5">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-sun font-bold text-ink">
                  {i + 1}
                </span>
                <p className="mt-3">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="impact-title" className="on-dark bg-house text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 id="impact-title" className="text-2xl font-bold sm:text-3xl">{t.home.impactTitle}</h2>
        <Suspense fallback={<p className="mt-4 text-on-dark-soft">…</p>}>
          <Impact t={t} />
        </Suspense>
        </div>
      </section>

      <section aria-labelledby="safety-title">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="safety-title" className="text-2xl font-bold text-brand sm:text-3xl">{t.home.safetyTitle}</h2>
          <p className="mt-4 max-w-3xl">{t.home.safetyBody}</p>
          <p className="card mt-5 max-w-3xl border-l-[6px] border-sun p-5 font-semibold">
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
  const data = await getPublicImpact();

  if (!data || data.items_shared === 0) {
    return <p className="mt-4 max-w-2xl text-lg text-on-dark-soft">{t.home.impactEmpty}</p>;
  }
  return (
    <>
      <ul className="mt-6 grid gap-4 sm:grid-cols-3">
        <li className="rounded-card bg-uplift p-5 text-lg font-semibold">{format(t.home.impactMembers, { count: data.community_members })}</li>
        <li className="rounded-card bg-uplift p-5 text-lg font-semibold">{format(t.home.impactItems, { count: data.items_shared })}</li>
        <li className="rounded-card bg-uplift p-5 text-lg font-semibold">{format(t.home.impactPeople, { count: data.people_helped })}</li>
      </ul>
      <p className="mt-3 text-sm text-on-dark-soft">{t.home.impactNote}</p>
    </>
  );
}
