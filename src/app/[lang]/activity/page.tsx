import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { requireMember } from "@/lib/auth";
import { memberError } from "@/lib/member-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { Icon } from "@/components/icon";
import { acceptInterest, declineInterest, resubmitListing, withdrawListing, withdrawRequest } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/activity">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.activity.title };
}

export default async function ActivityPage({ params, searchParams }: PageProps<"/[lang]/activity">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.activity.title}</h1>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <ActivityBody lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Sp = Promise<Record<string, string | string[] | undefined>>;
const ACTIVE_EX = ["accepted", "contact_shared", "handover_planned", "awaiting_confirmation", "incident_reported"];

async function ActivityBody({ lang, t, searchParams }: { lang: string; t: Messages; searchParams: Sp }) {
  const a = t.activity;
  const user = await requireMember(lang, `/${lang}/activity`);
  const sp = await searchParams;
  const db = await createSupabaseServerClient();

  const [{ data: listings }, { data: requests }, { data: interests }, { data: exchanges }] = await Promise.all([
    db.from("listings").select("id, status, review_note, created_at, items(title)").eq("owner_id", user.id).order("created_at", { ascending: false }),
    db.from("need_requests").select("id, title, status, created_at").eq("requester_id", user.id).order("created_at", { ascending: false }),
    db.from("interests").select("id, listing_id, status, created_at").eq("requester_id", user.id).order("created_at", { ascending: false }).limit(30),
    db.from("exchanges").select("id, listing_id, status, donor_id, recipient_id, handover_planned_for, updated_at")
      .or(`donor_id.eq.${user.id},recipient_id.eq.${user.id}`).order("updated_at", { ascending: false }).limit(30),
  ]);

  // Titles for items other people listed come from the public view.
  const ownTitles = new Map((listings ?? []).map((l) => [l.id as string, (l.items as unknown as { title: string } | null)?.title ?? ""]));
  const otherIds = [...new Set([...(interests ?? []).map((i) => i.listing_id as string), ...(exchanges ?? []).map((e) => e.listing_id as string)])].filter((x) => !ownTitles.has(x));
  const titles = new Map(ownTitles);
  if (otherIds.length) {
    const { data } = (await createSupabasePublicClient()?.from("public_listing_cards").select("listing_id, title").in("listing_id", otherIds)) ?? {};
    for (const r of data ?? []) titles.set(r.listing_id as string, r.title as string);
  }
  const title = (lid: string) => titles.get(lid) || a.itemGone;

  // Who asked for my live listings.
  const live = (listings ?? []).filter((l) => l.status === "available" || l.status === "reserved");
  const asked = new Map<string, { interest_id: string; display_name: string; message: string | null; status: string }[]>();
  await Promise.all(live.map(async (l) => {
    const { data } = await db.rpc("listing_interests", { p_listing_id: l.id });
    asked.set(l.id as string, ((data ?? []) as { interest_id: string; display_name: string; message: string | null; status: string }[]).filter((i) => i.status === "pending"));
  }));

  const ok = typeof sp.ok === "string" ? (a.ok as Record<string, string>)[sp.ok] : undefined;
  const err = typeof sp.err === "string" ? memberError(t, sp.err) : undefined;
  const draft = typeof sp.draft === "string" ? format(a.draftSaved, { reason: memberError(t, sp.draft) }) : undefined;
  const notice = sp.listed === "1" ? a.listed : sp.asked === "1" ? a.asked : ok;

  const activeEx = (exchanges ?? []).filter((e) => ACTIVE_EX.includes(e.status as string));
  const pastEx = (exchanges ?? []).filter((e) => !ACTIVE_EX.includes(e.status as string));

  return (
    <>
      {notice && <p className="card mt-6 border-l-4 border-success p-4" role="status">{notice}</p>}
      {(err || draft) && <p className="card mt-6 border-l-4 border-danger p-4" role="alert">{err ?? draft}</p>}

      <Section title={a.handovers} empty={activeEx.length ? undefined : a.noHandovers}>
        {activeEx.map((e) => (
          <Row key={e.id as string} title={title(e.listing_id as string)}
            meta={`${e.donor_id === user.id ? a.youGive : a.youReceive} · ${(a.exStatus as Record<string, string>)[e.status as string]}`}>
            <Link href={`/${lang}/handovers/${e.id}`} className="btn">{a.open}</Link>
          </Row>
        ))}
      </Section>

      <Section title={a.myListings} empty={listings?.length ? undefined : a.noListings} action={<Link href={`/${lang}/give`} className="btn-outline">{a.giveSomething}</Link>}>
        {(listings ?? []).map((l) => {
          const lid = l.id as string;
          const people = asked.get(lid) ?? [];
          return (
            <Row key={lid} title={title(lid)} meta={(a.listingStatus as Record<string, string>)[l.status as string]}
              note={l.status === "rejected" && l.review_note ? format(a.reviewNote, { note: l.review_note as string }) : undefined}>
              {(l.status === "available" || l.status === "reserved") && (
                <Link href={`/${lang}/items/${lid}`} className="btn-outline">{a.view}</Link>
              )}
              {(l.status === "draft" || l.status === "rejected") && (
                <form action={resubmitListing.bind(null, lang)}><input type="hidden" name="id" value={lid} /><button className="btn">{a.resubmit}</button></form>
              )}
              {["draft", "submitted", "available", "rejected"].includes(l.status as string) && (
                <form action={withdrawListing.bind(null, lang)}><input type="hidden" name="id" value={lid} /><button className="btn-outline">{a.withdraw}</button></form>
              )}
              {people.length > 0 && (
                <div className="mt-3 w-full">
                  <h4 className="font-bold">{format(people.length === 1 ? a.askedOne : a.askedMany, { count: people.length })}</h4>
                  <ul className="mt-2 grid gap-2">
                    {people.map((p) => (
                      <li key={p.interest_id} className="rounded-control bg-surface p-3">
                        <p className="font-semibold">{p.display_name}</p>
                        {p.message && <p className="mt-1 whitespace-pre-line">“{p.message}”</p>}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <form action={acceptInterest.bind(null, lang)}><input type="hidden" name="id" value={p.interest_id} />
                            <button className="btn">{format(a.accept, { name: p.display_name })}</button></form>
                          <form action={declineInterest.bind(null, lang)}><input type="hidden" name="id" value={p.interest_id} />
                            <button className="btn-outline">{a.decline}</button></form>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Row>
          );
        })}
      </Section>

      <Section title={a.myAsks} empty={interests?.length ? undefined : a.noAsks} action={<Link href={`/${lang}/find`} className="btn-outline">{a.findSomething}</Link>}>
        {(interests ?? []).map((i) => (
          <Row key={i.id as string} title={title(i.listing_id as string)} meta={(a.interestStatus as Record<string, string>)[i.status as string]}>
            {titles.has(i.listing_id as string) && <Link href={`/${lang}/items/${i.listing_id}`} className="btn-outline">{a.view}</Link>}
          </Row>
        ))}
      </Section>

      <Section title={a.myRequests} empty={requests?.length ? undefined : a.noRequests} action={<Link href={`/${lang}/ask`} className="btn-outline">{a.askSomething}</Link>}>
        {(requests ?? []).map((r) => (
          <Row key={r.id as string} title={r.title as string} meta={(a.requestStatus as Record<string, string>)[r.status as string]}>
            {(r.status === "open" || r.status === "matched") && (
              <form action={withdrawRequest.bind(null, lang)}><input type="hidden" name="id" value={r.id as string} /><button className="btn-outline">{a.withdraw}</button></form>
            )}
          </Row>
        ))}
      </Section>

      {pastEx.length > 0 && (
        <Section title={a.past}>
          {pastEx.map((e) => (
            <Row key={e.id as string} title={title(e.listing_id as string)} meta={(a.exStatus as Record<string, string>)[e.status as string]} />
          ))}
        </Section>
      )}
    </>
  );
}

function Section({ title, empty, action, children }: { title: string; empty?: string; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {empty ? <p className="mt-2 text-ink-soft">{empty}</p> : <ul className="mt-3 grid gap-3">{children}</ul>}
    </section>
  );
}

function Row({ title, meta, note, children }: { title: string; meta?: string; note?: string; children?: React.ReactNode }) {
  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <Icon name="package" className="mt-0.5 size-6 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{title}</h3>
          {meta && <p className="text-sm text-ink-soft">{meta}</p>}
          {note && <p className="mt-1 text-sm">{note}</p>}
        </div>
      </div>
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </li>
  );
}
