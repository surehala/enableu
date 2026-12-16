import { Suspense } from "react";
import Link from "next/link";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { getPublicImpact } from "@/lib/public-data";
import { Icon } from "@/components/icon";

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getMessages(lang);

  return (
    <>
      {/* Split hero (DESIGN-uenable.md): photo first on phones; indigo panel + photo side by side on desktop. */}
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <section aria-labelledby="hero-title" className="on-dark grid overflow-hidden rounded-[1.5rem] bg-house text-white min-[900px]:grid-cols-[45fr_55fr]">
          <div className="aspect-[4/3] min-[900px]:order-2 min-[900px]:aspect-auto">
            {/* eslint-disable-next-line @next/next/no-img-element -- one static, already-optimised photo */}
            <img src="/home/hero.jpg" alt="" width={1000} height={563} fetchPriority="high" className="size-full object-cover object-[50%_35%]" />
          </div>
          <div className="px-5 py-6 min-[900px]:self-center min-[900px]:px-9 min-[900px]:py-10">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-white/15 px-3 py-1 text-sm font-bold">
              <Icon name="map-pin" className="size-4" /> {t.home.heroChip}
            </p>
            <h1 id="hero-title" className="mt-3 text-3xl font-extrabold leading-tight break-words min-[900px]:text-[2.75rem]">
              {t.home.heroTitle}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-on-dark-soft">{t.home.heroBody}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href={`/${lang}/find`} className="btn bg-white text-house hover:bg-mint">
                <Icon name="search" className="size-5" /> {t.home.ctaFind}
              </Link>
              <Link href={`/${lang}/give`} className="btn-outline-on-dark">
                <Icon name="gift" className="size-5" /> {t.home.ctaShare}
              </Link>
            </div>
            <p className="mt-5 text-on-dark-soft">{t.home.trustLine}</p>
          </div>
        </section>
      </div>

      <section aria-labelledby="how-title" className="bg-ceramic">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 id="how-title" className="text-2xl font-bold text-brand sm:text-3xl">{t.home.howTitle}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[t.home.howStep1, t.home.howStep2, t.home.howStep3, t.home.howStep4].map((step, i) => (
              <li key={i} className="card p-5">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-primary font-bold text-white">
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
          <p className="card mt-5 max-w-3xl border-l-[6px] border-magenta p-5 font-semibold">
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
        <li className="rounded-card bg-uplift p-5 text-white text-lg font-semibold">{format(t.home.impactMembers, { count: data.community_members })}</li>
        <li className="rounded-card bg-uplift p-5 text-white text-lg font-semibold">{format(t.home.impactItems, { count: data.items_shared })}</li>
        <li className="rounded-card bg-uplift p-5 text-white text-lg font-semibold">{format(t.home.impactPeople, { count: data.people_helped })}</li>
      </ul>
      <p className="mt-3 text-sm text-on-dark-soft">{t.home.impactNote}</p>
    </>
  );
}
