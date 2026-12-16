import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { requireMember } from "@/lib/auth";
import { getCard } from "@/lib/listings";
import { memberError } from "@/lib/member-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { operator } from "@/config/operator";
import { Icon } from "@/components/icon";
import { askCoordinator, cancelHandover, confirmHandover, planHandover, shareContact } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/handovers/[id]">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.handover.title };
}

export default function HandoverPage({ params, searchParams }: PageProps<"/[lang]/handovers/[id]">) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="mt-6">…</p>}>
        <HandoverBody params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const STEPS = ["accepted", "contact_shared", "handover_planned", "completed"] as const;
const fieldClass = "block min-h-12 w-full rounded-control border-2 border-line bg-raised px-3 text-lg focus:border-primary";

async function HandoverBody({ params, searchParams }: {
  params: Promise<{ lang: string; id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang, id } = await params;
  const t: Messages = await getMessages(lang);
  const h = t.handover;
  const sp = await searchParams;
  const user = await requireMember(lang, `/${lang}/handovers/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createSupabaseServerClient();
  const { data: ex } = await db.from("exchanges").select("*").eq("id", id).maybeSingle();
  if (!ex) notFound();

  const giving = ex.donor_id === user.id;
  const status = ex.status as string;
  const myConsent = giving ? ex.donor_contact_consent : ex.recipient_contact_consent;
  const theirConsent = giving ? ex.recipient_contact_consent : ex.donor_contact_consent;
  const iConfirmed = Boolean(giving ? ex.donor_confirmed_at : ex.recipient_confirmed_at);
  const [{ data: otherName }, card] = await Promise.all([db.rpc("exchange_party_name", { p_exchange_id: id }), getCard(ex.listing_id)]);
  const name = (otherName as string | null) ?? h.theOtherPerson;

  type Contact = { display_name: string; phone: string | null; email: string | null };
  let contact: Contact | null = null;
  if (["contact_shared", "handover_planned", "awaiting_confirmation"].includes(status) && myConsent && theirConsent) {
    const { data } = await db.rpc("get_exchange_contact", { p_exchange_id: id });
    contact = (data as Contact[] | null)?.[0] ?? null;
  }
  let checklist: string[] = [];
  if (card && ["handover_planned", "awaiting_confirmation"].includes(status)) {
    const { data } = (await createSupabasePublicClient()?.from("category_policies").select("handover_checklist_en").eq("category_id", card.category_id).maybeSingle()) ?? {};
    checklist = (data?.handover_checklist_en as string[] | undefined) ?? [];
  }

  const ok = typeof sp.ok === "string" ? (h.ok as Record<string, string>)[sp.ok] : undefined;
  const errCode = typeof sp.err === "string" ? sp.err : undefined;
  const err = errCode === "checklist" ? h.errChecklist : errCode === "plan_missing" ? h.errPlan : errCode ? memberError(t, errCode) : undefined;
  const stepIndex = status === "awaiting_confirmation" ? 2 : Math.max(0, STEPS.indexOf(status as (typeof STEPS)[number]));
  const closed = ["completed", "cancelled", "no_show"].includes(status);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Link href={`/${lang}/activity`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline">
        <Icon name="arrow-left" className="size-5" /> {h.back}
      </Link>
      <h1 className="mt-2 text-3xl font-bold">{h.title}</h1>
      <p className="mt-2 text-lg">
        {card?.title ?? ""} · {giving ? format(h.givingTo, { name }) : format(h.receivingFrom, { name })}
      </p>
      {ok && <p className="card mt-4 border-l-4 border-success p-4" role="status">{ok}</p>}
      {err && <p className="card mt-4 border-l-4 border-danger p-4" role="alert">{err}</p>}

      {!["cancelled", "no_show", "incident_reported"].includes(status) && (
        <ol className="mt-6 grid grid-cols-4 gap-1 text-center text-sm" aria-label={h.progress}>
          {[h.step1, h.step2, h.step3, h.step4].map((label, i) => (
            <li key={label} aria-current={i === stepIndex ? "step" : undefined}
              className={`rounded-control px-1 py-2 ${i < stepIndex || status === "completed" ? "bg-mint text-primary-strong" : i === stepIndex ? "bg-primary font-bold text-white" : "bg-ceramic text-ink-soft"}`}>
              <span className="sr-only">{i < stepIndex ? h.done : ""}</span>{label}
            </li>
          ))}
        </ol>
      )}

      {status === "incident_reported" && <p className="card mt-6 border-l-4 border-amber p-4">{h.paused}</p>}
      {status === "cancelled" || status === "no_show" ? <p className="card mt-6 p-4">{h.cancelledNote}</p> : null}
      {status === "completed" && <p className="card mt-6 border-l-4 border-success p-4">{giving ? h.completedGiver : h.completedReceiver}</p>}

      {status === "accepted" && (
        <section className="card mt-6 p-5">
          <h2 className="text-xl font-bold">{h.contactTitle}</h2>
          <p className="mt-2">{h.contactBody}</p>
          {ex.coordinator_requested ? (
            <p className="mt-3 rounded-control bg-mint p-3">{h.coordinatorAsked}</p>
          ) : myConsent ? (
            <p className="mt-3 rounded-control bg-mint p-3">{format(h.waitingFor, { name })}</p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3">
              <form action={shareContact.bind(null, lang, id)}><button className="btn">{h.share}</button></form>
              <form action={askCoordinator.bind(null, lang, id)}><button className="btn-outline">{h.viaCoordinator}</button></form>
            </div>
          )}
          {theirConsent && !myConsent && <p className="mt-3 text-sm text-ink-soft">{format(h.theyAgreed, { name })}</p>}
        </section>
      )}

      {contact && (
        <section className="card mt-6 p-5">
          <h2 className="text-xl font-bold">{format(h.contactOf, { name: contact.display_name })}</h2>
          <ul className="mt-3 grid gap-2">
            {contact.phone && (
              <li><a className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline" href={`tel:+${contact.phone.replace(/\D/g, "")}`}><Icon name="phone" className="size-5" /> +{contact.phone.replace(/\D/g, "")}</a></li>
            )}
            {contact.email && (
              <li><a className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline" href={`mailto:${contact.email}`}><Icon name="mail" className="size-5" /> {contact.email}</a></li>
            )}
          </ul>
          <p className="mt-2 text-sm text-ink-soft">{h.contactPrivacy}</p>
        </section>
      )}

      {(status === "contact_shared" || status === "handover_planned" || (status === "accepted" && ex.coordinator_requested)) && (
        <section className="card mt-6 p-5">
          <h2 className="text-xl font-bold">{status === "handover_planned" ? h.planChange : h.planTitle}</h2>
          {status === "handover_planned" && ex.handover_planned_for && (
            <p className="mt-2 font-semibold">{format(h.planned, { place: t.places[ex.handover_place as keyof Messages["places"]], date: new Date(ex.handover_planned_for + "T00:00:00").toLocaleDateString(lang === "en" ? "en-IN" : `${lang}-IN`, { weekday: "long", day: "numeric", month: "long" }) })}</p>
          )}
          <p className="mt-2 text-ink-soft">{h.planSafety}</p>
          <form action={planHandover.bind(null, lang, id)} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="place" className="block font-semibold">{h.place}</label>
              <select id="place" name="place" required defaultValue={(ex.handover_place as string) ?? "public_place"} className={`${fieldClass} mt-2`}>
                {(["public_place", "partner_centre", "donor_home", "other"] as const).map((p) => <option key={p} value={p}>{t.places[p]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="date" className="block font-semibold">{h.date}</label>
              <input id="date" name="date" type="date" required min={today} defaultValue={(ex.handover_planned_for as string) ?? ""} className={`${fieldClass} mt-2`} />
            </div>
            <div className="sm:col-span-2"><button className="btn">{h.savePlan}</button></div>
          </form>
        </section>
      )}

      {(status === "handover_planned" || status === "awaiting_confirmation") && (
        <section className="card mt-6 p-5">
          <h2 className="text-xl font-bold">{h.confirmTitle}</h2>
          {iConfirmed ? (
            <p className="mt-2 rounded-control bg-mint p-3">{format(h.waitingConfirm, { name })}</p>
          ) : (
            <form action={confirmHandover.bind(null, lang, id)} className="mt-3">
              <input type="hidden" name="total" value={checklist.length} />
              <fieldset>
                <legend className="font-semibold">{h.checklist}</legend>
                <ul className="mt-2 grid gap-2">
                  {checklist.map((c, i) => (
                    <li key={i}><label className="flex min-h-12 items-start gap-3"><input type="checkbox" name="check" value={i} className="mt-1 size-6 shrink-0 accent-primary" /><span lang="en">{c}</span></label></li>
                  ))}
                  <li><label className="flex min-h-12 items-start gap-3"><input type="checkbox" name="done" className="mt-1 size-6 shrink-0 accent-primary" /><span>{giving ? h.doneGiver : h.doneReceiver}</span></label></li>
                </ul>
              </fieldset>
              <button className="btn mt-4">{h.confirm}</button>
            </form>
          )}
        </section>
      )}

      {!closed && (
        <section className="mt-8 border-t border-line-soft pt-6">
          <h2 className="text-lg font-bold">{h.problemTitle}</h2>
          <p className="mt-1 text-ink-soft">{format(h.problemBody, { email: operator.contactEmail ?? "" })}</p>
          <p className="mt-3">
            <Link href={`/${lang}/report?type=exchange&id=${id}`} className="inline-flex min-h-12 items-center gap-2 font-semibold text-danger underline underline-offset-4">
              <Icon name="alert-triangle" className="size-5" /> {h.report}
            </Link>
          </p>
          {status !== "incident_reported" && (
            <details className="mt-3">
              <summary className="inline-flex min-h-12 cursor-pointer items-center font-semibold text-primary">{h.cancelTitle}</summary>
              <form action={cancelHandover.bind(null, lang, id)} className="mt-3 grid gap-3">
                <fieldset>
                  <legend className="font-semibold">{h.cancelWhy}</legend>
                  <label className="mt-2 flex min-h-12 items-center gap-3"><input type="radio" name="outcome" value="cancelled" defaultChecked className="size-5 accent-primary" /> {h.cancelPlans}</label>
                  <label className="flex min-h-12 items-center gap-3"><input type="radio" name="outcome" value="no_show" className="size-5 accent-primary" /> {format(h.cancelNoShow, { name })}</label>
                </fieldset>
                <div>
                  <label htmlFor="reason" className="block font-semibold">{h.cancelNote}</label>
                  <textarea id="reason" name="reason" rows={2} maxLength={500} className={`${fieldClass} mt-2 py-2`} />
                </div>
                <div><button className="btn-outline">{h.cancel}</button></div>
              </form>
            </details>
          )}
        </section>
      )}
    </>
  );
}
