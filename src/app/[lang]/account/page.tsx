import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { format, getMessages } from "@/i18n/dictionaries";
import { isStaff, requireMember } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOut } from "../sign-in/actions";
import { Icon } from "@/components/icon";

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.account.title };
}

export default async function AccountPage({ params }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-3xl font-bold">{t.account.title}</h1>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <AccountBody lang={lang} />
      </Suspense>
    </div>
  );
}

async function AccountBody({ lang }: { lang: string }) {
  const t = await getMessages(lang);
  const user = await requireMember(lang);
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).single();
  const staff = await isStaff();
  return (
    <>
      <p className="mt-3 text-lg">{format(t.account.greeting, { name: profile?.display_name ?? "" })}</p>
      <ul className="mt-6 grid gap-3">
        {([["activity", t.activity.title, "arrows-exchange"], ["give", t.give.title, "gift"], ["ask", t.ask.pageTitle, "hand-stop"], ["find", t.find.title, "search"]] as const).map(([href, label, icon]) => (
          <li key={href}>
            <Link href={`/${lang}/${href}`} className="card flex min-h-14 items-center gap-3 p-4 font-semibold hover:border-primary">
              <Icon name={icon} className="size-6 text-primary" /> {label}
              <Icon name="chevron-right" className="ml-auto size-5 text-ink-soft" />
            </Link>
          </li>
        ))}
      </ul>
      {staff && (
        <p className="mt-6">
          <Link href="/en/admin" className="btn">
            {t.account.adminLink}
          </Link>
        </p>
      )}
      <form action={signOut.bind(null, lang)} className="mt-8">
        <button type="submit" className="btn-outline">
          {t.auth.signOut}
        </button>
      </form>
    </>
  );
}
