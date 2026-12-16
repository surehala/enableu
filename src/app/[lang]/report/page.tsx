import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getMessages, type Messages } from "@/i18n/dictionaries";
import { requireMember } from "@/lib/auth";
import { memberError } from "@/lib/member-errors";
import { operator } from "@/config/operator";
import { REPORT_REASONS } from "@/lib/reports";
import { sendReport } from "./actions";

export async function generateMetadata({ params }: PageProps<"/[lang]/report">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.report.title };
}

export default async function ReportPage({ params, searchParams }: PageProps<"/[lang]/report">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.report.title}</h1>
      <p className="card mt-4 border-l-4 border-danger p-4 font-semibold">{t.report.emergency}</p>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <ReportBody lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ReportBody({ lang, t, searchParams }: { lang: string; t: Messages; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const r = t.report;
  const sp = await searchParams;
  const type = typeof sp.type === "string" ? sp.type : "";
  const id = typeof sp.id === "string" ? sp.id : "";
  await requireMember(lang, `/${lang}/report?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`);
  if (sp.sent === "1") {
    return (
      <div className="card mt-6 border-l-4 border-success p-5" role="status">
        <p className="font-semibold">{r.sent}</p>
        <p className="mt-2">{r.sentBody}</p>
        <Link href={`/${lang}/activity`} className="btn mt-4">{t.activity.title}</Link>
      </div>
    );
  }
  const err = sp.err === "reason" ? r.errReason : typeof sp.err === "string" ? memberError(t, sp.err) : undefined;
  if (!type || !id) {
    return <p className="mt-6">{r.noTarget.replace("{email}", operator.contactEmail ?? "")}</p>;
  }
  return (
    <form action={sendReport.bind(null, lang)} className="card mt-6 p-5">
      {err && <p className="mb-4 font-semibold text-danger" role="alert">{err}</p>}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={id} />
      <fieldset>
        <legend className="font-semibold">{type === "exchange" ? r.whatHandover : r.whatListing}</legend>
        <div className="mt-2 grid gap-1">
          {REPORT_REASONS.filter((x) => type === "exchange" || x !== "no_show").map((x, i) => (
            <label key={x} className="flex min-h-12 items-center gap-3">
              <input type="radio" name="reason" value={x} required id={i === 0 ? "reason" : undefined} className="size-5 accent-primary" />
              {r.reasons[x]}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor="details" className="mt-4 block font-semibold">{r.details}</label>
      <p id="details-hint" className="mt-1 text-sm text-ink-soft">{r.detailsHint}</p>
      <textarea id="details" name="details" rows={4} maxLength={1000} aria-describedby="details-hint"
        className="mt-2 block w-full rounded-control border-2 border-line bg-raised px-3 py-2 text-lg focus:border-primary" />
      <p className="mt-3 text-sm text-ink-soft">{r.whatHappens}</p>
      <button className="btn mt-4">{r.submit}</button>
    </form>
  );
}
