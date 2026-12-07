import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { format, getMessages } from "@/i18n/dictionaries";
import { isStaff, requireMember } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOut } from "../sign-in/actions";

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
      <p className="mt-2 text-ink-soft">{t.account.comingSoon}</p>
      {staff && (
        <p className="mt-6">
          <Link href="/en/admin" className="inline-flex min-h-12 items-center rounded-control bg-primary px-6 font-semibold text-white hover:bg-primary-strong">
            {t.account.adminLink}
          </Link>
        </p>
      )}
      <form action={signOut.bind(null, lang)} className="mt-8">
        <button type="submit" className="inline-flex min-h-12 items-center rounded-control border-2 border-primary px-6 font-semibold text-primary">
          {t.auth.signOut}
        </button>
      </form>
    </>
  );
}
