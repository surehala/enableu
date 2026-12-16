import Link from "next/link";
import type { Messages } from "@/i18n/dictionaries";
import { format } from "@/i18n/dictionaries";
import { localName, type CardWithPhoto } from "@/lib/listings";
import { categoryIcon } from "@/lib/category-icons";
import { Icon } from "./icon";

export function Badges({ card, t }: { card: CardWithPhoto; t: Messages }) {
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {card.status === "reserved" ? (
        <span className="badge bg-ceramic text-ink">{t.listing.reserved}</span>
      ) : card.pathway === "REVIEW_REQUIRED" ? (
        <span className="badge bg-amber-bg text-amber">{t.listing.review}</span>
      ) : (
        <span className="badge bg-mint text-primary-strong">{t.listing.direct}</span>
      )}
      {card.cost_amount > 0 ? (
        <span className="badge bg-amber-bg text-amber">{format(t.listing.cost, { amount: card.cost_amount })}</span>
      ) : (
        <span className="badge bg-mint text-primary-strong">{t.listing.free}</span>
      )}
    </span>
  );
}

export function ListingCard({ card, lang, t }: { card: CardWithPhoto; lang: string; t: Messages }) {
  const photo = card.photoUrls[0];
  return (
    <li className="card overflow-hidden">
      <Link href={`/${lang}/items/${card.listing_id}`} className="group grid h-full grid-cols-[6rem_minmax(0,1fr)] gap-3 p-3 sm:grid-cols-1 sm:p-0">
        <span className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-ceramic sm:aspect-[4/3] sm:rounded-none">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed, already-small photo
            <img src={photo} alt="" className="size-full object-cover" loading="lazy" />
          ) : (
            <Icon name={categoryIcon[card.category_slug] ?? "dots"} className="size-10 text-primary" />
          )}
        </span>
        <span className="block sm:p-4">
          <span className="block font-bold text-ink group-hover:text-primary group-hover:underline">{card.title}</span>
          <span className="mt-0.5 block text-sm text-ink-soft">
            {t.condition[card.condition]} · {localName(card, lang, "locality_")}
          </span>
          <Badges card={card} t={t} />
        </span>
      </Link>
    </li>
  );
}
