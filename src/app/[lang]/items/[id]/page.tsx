import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { getCard, localName } from "@/lib/listings";
import { getCurrentUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { categoryIcon } from "@/lib/category-icons";
import { Badges } from "@/components/listing-card";
import { Icon } from "@/components/icon";
import { RequestForm } from "./request-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/items/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  const t = await getMessages(lang);
  const card = await getCard(id);
  return { title: card?.title ?? t.find.title };
}

// The item id is only known at request time, so the whole page streams in.
export default function ItemPage({ params, searchParams }: PageProps<"/[lang]/items/[id]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <Suspense fallback={<p className="mt-6">…</p>}>
        <ItemBody params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ItemBody({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang, id } = await params;
  const t: Messages = await getMessages(lang);
  const sp = await searchParams;
  const card = await getCard(id);
  if (!card) notFound();
  const user = await getCurrentUser();
  let myInterest: string | null = null;
  let mine = false;
  if (user) {
    const supabase = await createSupabaseServerClient();
    const [{ data: interest }, { data: own }] = await Promise.all([
      supabase.from("interests").select("status").eq("listing_id", id).eq("requester_id", user.id).in("status", ["pending", "accepted"]).maybeSingle(),
      supabase.from("listings").select("id").eq("id", id).eq("owner_id", user.id).maybeSingle(),
    ]);
    myInterest = (interest?.status as string | undefined) ?? null;
    mine = Boolean(own);
  }
  const here = `/${lang}/items/${id}`;
  const ages = card.suits_age_bands.map((a) => t.age[a]).join(", ");

  return (
    <>
    <Link href={`/${lang}/find`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">
      <Icon name="arrow-left" className="size-5" /> {t.item.back}
    </Link>
    <article className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        {card.photoUrls.length ? (
          <ul className="grid gap-2" aria-label={t.item.photos}>
            {card.photoUrls.map((url, i) => (
              <li key={url} className={i === 0 ? "" : "inline-block"}>
                {/* eslint-disable-next-line @next/next/no-img-element -- signed, already-small photo */}
                <img src={url} alt={card.photos[i]?.alt || format(t.item.photoAlt, { n: i + 1, title: card.title })}
                  className="w-full rounded-card bg-ceramic object-contain" style={{ maxHeight: i === 0 ? "28rem" : "16rem" }} loading={i ? "lazy" : "eager"} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-card bg-ceramic text-ink-soft">
            <Icon name={categoryIcon[card.category_slug] ?? "dots"} className="size-16 text-primary" />
            {t.listing.noPhoto}
          </div>
        )}
      </div>

      <div>
        <p className="text-sm font-semibold text-ink-soft">{localName(card, lang, "category_")}</p>
        <h1 className="mt-1 text-3xl font-bold">{card.title}</h1>
        <Badges card={card} t={t} />

        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="font-semibold">{t.item.condition}</dt>
          <dd>{t.condition[card.condition]}</dd>
          <dt className="font-semibold">{t.item.area}</dt>
          <dd>{localName(card, lang, "locality_")}</dd>
          {ages && (<><dt className="font-semibold">{t.item.ages}</dt><dd>{ages}</dd></>)}
          {card.brand_model && (<><dt className="font-semibold">{t.item.model}</dt><dd>{card.brand_model}</dd></>)}
          {card.approx_age_years != null && (<><dt className="font-semibold">{t.item.age}</dt><dd>{format(t.item.years, { n: card.approx_age_years })}</dd></>)}
        </dl>

        {card.description && <p className="mt-5 whitespace-pre-line">{card.description}</p>}
        {card.defects && (
          <div className="mt-4">
            <h2 className="font-bold">{t.item.defects}</h2>
            <p className="whitespace-pre-line">{card.defects}</p>
          </div>
        )}
        {card.accessories && (
          <div className="mt-4">
            <h2 className="font-bold">{t.item.accessories}</h2>
            <p className="whitespace-pre-line">{card.accessories}</p>
          </div>
        )}

        <div className="card mt-5 border-l-4 border-amber p-4">
          <h2 className="flex items-center gap-2 font-bold"><Icon name="shield-check" className="size-5 text-primary" /> {t.item.costTitle}</h2>
          <p className="mt-1">
            {card.cost_amount > 0 ? format(t.item.costSome, { amount: card.cost_amount }) : t.item.costNone}
          </p>
          {card.cost_amount > 0 && card.cost_note && <p className="mt-1 text-ink-soft">“{card.cost_note}”</p>}
          <p className="mt-2 font-semibold">{t.item.neverPay}</p>
          {card.pathway === "REVIEW_REQUIRED" && <p className="mt-2">{t.item.reviewNote}</p>}
        </div>

        <section aria-labelledby="ask-h" className="mt-6">
          <h2 id="ask-h" className="text-xl font-bold">{t.item.askTitle}</h2>
          {sp.sent === "1" || myInterest === "pending" ? (
            <p className="card mt-3 border-l-4 border-success p-4" role="status">
              {t.item.sent} <Link href={`/${lang}/activity`} className="font-semibold text-primary underline">{t.item.seeActivity}</Link>
            </p>
          ) : myInterest === "accepted" ? (
            <p className="card mt-3 p-4">
              {t.item.accepted} <Link href={`/${lang}/activity`} className="font-semibold text-primary underline">{t.item.seeActivity}</Link>
            </p>
          ) : mine ? (
            <p className="mt-3 text-ink-soft">{t.item.yours}</p>
          ) : card.status === "reserved" ? (
            <p className="mt-3 text-ink-soft">{t.item.reservedNote}</p>
          ) : !user ? (
            <>
              <p className="mt-2">{t.item.signInFirst}</p>
              <Link href={`/${lang}/sign-in?next=${encodeURIComponent(here)}`} className="btn mt-3">{t.item.signInButton}</Link>
            </>
          ) : (
            <div className="mt-3">
              <p className="mb-4 text-ink-soft">{t.item.askIntro}</p>
              <RequestForm lang={lang} listingId={id} copy={{
                errorTitle: t.common.errorSummaryTitle,
                messageLabel: t.item.messageLabel,
                messageHint: t.item.messageHint,
                rules: t.item.rules,
                submit: t.item.submit,
                sending: t.item.sending,
              }} />
            </div>
          )}
        </section>

        <p className="mt-8">
          <Link href={`/${lang}/report?type=listing&id=${id}`} className="inline-flex min-h-12 items-center gap-2 text-ink-soft underline underline-offset-4 hover:text-danger">
            <Icon name="alert-triangle" className="size-5" /> {t.item.report}
          </Link>
        </p>
      </div>
    </article>
    </>
  );
}
