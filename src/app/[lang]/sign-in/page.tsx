import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/dictionaries";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { phoneSignInEnabled } from "./phone-enabled";
import { SignInForm } from "./sign-in-form";
import { TestPasswordForm } from "./test-password-form";
import { testPasswordSignInEnabled } from "./test-accounts";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-in">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.auth.signInTitle };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-3xl font-bold">{t.auth.signInTitle}</h1>
      <p className="mt-3 text-lg">{t.auth.signInIntro}</p>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <SignInBody lang={lang} searchParams={searchParams} />
      </Suspense>
      <p className="mt-8 text-sm text-ink-soft">{t.auth.phoneProofNote}</p>
    </div>
  );
}

async function SignInBody({ lang, searchParams }: { lang: string; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const t = await getMessages(lang);
  const sp = await searchParams;
  const next = safeNext(sp.next, lang);
  if (!isSupabaseConfigured) return <p className="mt-6 rounded-card bg-amber-bg p-4">{t.auth.errors.send_failed}</p>;
  if (await getCurrentUser()) redirect(next);
  const phoneEnabled = await phoneSignInEnabled();
  const testMode = testPasswordSignInEnabled();
  return (
    <>
    {testMode && (
      <section aria-labelledby="test-h" className="card mt-6 border-l-[6px] border-magenta p-5 sm:p-6">
        <h2 id="test-h" className="text-xl font-bold text-brand">{t.auth.testTitle}</h2>
        <p className="mb-4 mt-1 text-ink-soft">{t.auth.testIntro}</p>
        <TestPasswordForm
          lang={lang}
          next={next}
          copy={{ emailLabel: t.auth.emailLabel, passwordLabel: t.auth.passwordLabel, submit: t.auth.testSubmit, checking: t.auth.checking, errorTitle: t.common.errorSummaryTitle }}
        />
      </section>
    )}
    {testMode && <h2 className="mt-8 text-xl font-bold text-brand">{t.auth.orCode}</h2>}
    <div className="card mt-6 p-5 sm:p-6">
      {sp.expired === "1" && <p role="status" className="mb-4 rounded-card bg-amber-bg p-4">{t.auth.errors.expired}</p>}
      <SignInForm
        lang={lang}
        next={next}
        phoneEnabled={phoneEnabled}
        copy={{
          methodLegend: t.auth.methodLegend, methodPhone: t.auth.methodPhone, methodEmail: t.auth.methodEmail,
          phoneLabel: t.auth.phoneLabel, phoneHint: t.auth.phoneHint, emailLabel: t.auth.emailLabel,
          sendCode: t.auth.sendCode, sending: t.auth.sending, phoneUnavailable: t.auth.phoneUnavailable,
          errorTitle: t.common.errorSummaryTitle,
        }}
      />
    </div>
    </>
  );
}
