import type { Metadata } from "next";
import Link from "next/link";
import { format, getMessages, type Messages } from "@/i18n/dictionaries";
import { AGE_BANDS, CONDITIONS, countByCategory, getReferenceData, localName, parseFilters, searchCards, type Filters } from "@/lib/listings";
import { categoryIcon } from "@/lib/category-icons";
import { ListingCard } from "@/components/listing-card";
import { Icon } from "@/components/icon";

// Find renders completely on the server before it is sent (no streaming), so
// search and filters work on slow phones and with JavaScript off.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[lang]/find">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.find.title };
}

export default async function FindPage({ params, searchParams }: PageProps<"/[lang]/find">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.find.title}</h1>
      <p className="mt-2 text-ink-soft">{t.find.intro}</p>
      <FindBody lang={lang} t={t} searchParams={searchParams} />
    </div>
  );
}

const selectClass =
  "block min-h-12 w-full rounded-control border-2 border-line bg-raised px-3 text-base focus:border-primary";

async function FindBody({
  lang,
  t,
  searchParams,
}: {
  lang: string;
  t: Messages;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const f = parseFilters(await searchParams);
  const [{ categories, localities }, counts, cards] = await Promise.all([getReferenceData(), countByCategory(), searchCards(f)]);
  const filtered = Boolean(f.q || f.cat || f.area || f.cond || f.age || f.free);
  const browseable = categories.filter((c) => c.pathway !== "REFERRAL_ONLY");

  return (
    <>
      {/* A plain GET form: works without JavaScript and every result has a shareable link. */}
      <form method="get" action={`/${lang}/find`} className="card mt-6 p-4" role="search">
        <label htmlFor="q" className="block font-semibold">
          {t.find.searchLabel}
        </label>
        <p id="q-hint" className="mt-1 text-sm text-ink-soft">
          {t.find.searchHint}
        </p>
        <div className="mt-2 flex gap-2">
          <input id="q" name="q" type="search" defaultValue={f.q ?? ""} aria-describedby="q-hint" maxLength={60} className={selectClass} />
          <button type="submit" className="btn shrink-0">
            <Icon name="search" className="size-5" />
            <span className="sr-only sm:not-sr-only">{t.find.searchButton}</span>
          </button>
        </div>
        <details className="mt-4" open={Boolean(f.cat || f.area || f.cond || f.age || f.free)}>
          <summary className="inline-flex min-h-12 cursor-pointer items-center gap-2 font-semibold text-primary">
            <Icon name="filter" className="size-5" /> {t.find.filters}
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <FilterSelect id="cat" label={t.find.type} any={t.find.anyType} value={f.cat}
              options={browseable.map((c) => [c.slug, localName(c, lang)])} />
            <FilterSelect id="area" label={t.find.area} any={t.find.anyArea} value={f.area}
              options={localities.map((l) => [l.slug, localName(l, lang)])} />
            <FilterSelect id="cond" label={t.find.condition} any={t.find.anyCondition} value={f.cond}
              options={CONDITIONS.map((c) => [c, t.condition[c]])} />
            <FilterSelect id="age" label={t.find.age} any={t.find.anyAge} value={f.age}
              options={AGE_BANDS.map((a) => [a, t.age[a]])} />
            <label className="flex min-h-12 items-center gap-3 sm:col-span-2">
              <input type="checkbox" name="free" value="1" defaultChecked={f.free} className="size-6 accent-primary" />
              {t.find.freeOnly}
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className="btn">{t.find.apply}</button>
            {filtered && (
              <Link href={`/${lang}/find`} className="btn-outline">
                {t.find.clear}
              </Link>
            )}
          </div>
        </details>
      </form>

      {!filtered && browseable.length > 0 && (
        <section aria-labelledby="browse" className="mt-8">
          <h2 id="browse" className="text-xl font-bold">{t.find.browse}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {browseable.map((c) => (
              <li key={c.slug}>
                <Link href={`/${lang}/find?cat=${c.slug}`} className="card flex min-h-20 items-center gap-3 p-3 hover:border-primary">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-mint">
                    <Icon name={categoryIcon[c.slug] ?? "dots"} className="size-6 text-primary" />
                  </span>
                  <span>
                    <span className="block font-semibold leading-tight">{localName(c, lang)}</span>
                    <span className="text-sm text-ink-soft">
                      {(counts[c.slug] ?? 0) === 1 ? t.find.countOne : format(t.find.count, { count: counts[c.slug] ?? 0 })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="results" className="mt-8">
        <h2 id="results" className="text-xl font-bold">
          {t.find.results}{" "}
          {cards && (
            <span className="text-base font-normal text-ink-soft" role="status">
              ({cards.length === 1 ? t.find.countOne : format(t.find.count, { count: cards.length })})
            </span>
          )}
        </h2>
        {cards === null ? (
          <p className="card mt-3 border-l-4 border-danger p-4" role="alert">{t.find.unavailable}</p>
        ) : cards.length === 0 ? (
          <p className="mt-3 text-ink-soft">{t.find.empty}</p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((c) => (
              <ListingCard key={c.listing_id} card={c} lang={lang} t={t} />
            ))}
          </ul>
        )}
      </section>

      <AskPrompt lang={lang} t={t} />
    </>
  );
}

function FilterSelect({ id, label, any, value, options }: { id: keyof Filters; label: string; any: string; value?: string; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={`f-${id}`} className="block font-semibold">{label}</label>
      <select id={`f-${id}`} name={id} defaultValue={value ?? ""} className={`${selectClass} mt-2`}>
        <option value="">{any}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}

function AskPrompt({ lang, t }: { lang: string; t: Messages }) {
  return (
    <aside className="card mt-10 flex flex-col gap-3 bg-mint p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-lg font-bold">{t.find.askTitle}</h2>
        <p className="text-ink-soft">{t.find.askBody}</p>
      </div>
      <Link href={`/${lang}/ask`} className="btn shrink-0">{t.find.askButton}</Link>
    </aside>
  );
}
