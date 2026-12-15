import { brand } from "@/config/brand";
import { operator } from "@/config/operator";
import { format, getMessages } from "@/i18n/dictionaries";
import type { LegalSection } from "@/content/legal";

const TBC = "to be confirmed";

export function fill(text: string): string {
  return text
    .replaceAll("{appName}", brand.name)
    .replaceAll("{operator}", operator.legalName ?? `the ${brand.name} founders (legal operator ${TBC})`)
    .replaceAll("{city}", operator.city)
    .replaceAll("{contact}", [operator.contactEmail, operator.contactPhone].filter(Boolean).join(", ") || TBC)
    .replaceAll("{grievance}", operator.grievanceOfficer ?? `the ${brand.name} grievance contact (${TBC})`);
}

export async function LegalPage({ lang, title, sections }: { lang: string; title: string; sections: LegalSection[] }) {
  const t = await getMessages(lang);
  const updated = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(new Date(`${operator.termsUpdated}T12:00:00+05:30`));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p role="note" className="card mb-6 border-l-[6px] border-sun p-4">{t.legal.draftBanner}</p>
      {lang !== "en" && <p className="card mb-6 p-4">{t.legal.englishOnly}</p>}
      {/* The text below is English, so it is marked as such for screen readers (WCAG 3.1.2). */}
      <article lang="en">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-ink-soft">{format(t.legal.lastUpdated, { date: updated })} · version {operator.termsVersion}</p>
        <nav aria-label={t.legal.contents} className="card mt-6 p-4">
          <ul className="grid gap-1 sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="inline-flex min-h-11 items-center text-primary underline underline-offset-4">{fill(s.heading)}</a></li>
            ))}
          </ul>
        </nav>
        <LegalSections sections={sections} />
      </article>
    </div>
  );
}

/** The body of a legal document. Also shown inside the sign-up step so people can read it without leaving. */
export function LegalSections({ sections, headingLevel = 2, idPrefix = "" }: { sections: LegalSection[]; headingLevel?: 2 | 3; idPrefix?: string }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return sections.map((s) => (
    <section key={s.id} id={`${idPrefix}${s.id}`} aria-labelledby={`${idPrefix}${s.id}-h`} className="mt-8 scroll-mt-4 first:mt-0">
      <H id={`${idPrefix}${s.id}-h`} className={headingLevel === 2 ? "text-xl font-bold" : "text-lg font-bold"}>{fill(s.heading)}</H>
      {s.body.map((part, i) =>
        Array.isArray(part) ? (
          <ul key={i} className="mt-3 list-disc space-y-2 pl-6">{part.map((li, j) => <li key={j}>{fill(li)}</li>)}</ul>
        ) : (
          <p key={i} className="mt-3 leading-relaxed">{fill(part)}</p>
        ),
      )}
    </section>
  ));
}
