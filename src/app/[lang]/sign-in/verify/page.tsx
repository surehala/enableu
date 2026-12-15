import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { format, getMessages } from "@/i18n/dictionaries";
import { maskTarget } from "@/lib/otp-target";
import { readPending } from "@/lib/otp-cookie";
import { VerifyForm } from "./verify-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-in/verify">): Promise<Metadata> {
  const t = await getMessages((await params).lang);
  return { title: t.auth.verifyTitle };
}

export default async function VerifyPage({ params }: PageProps<"/[lang]/sign-in/verify">) {
  const { lang } = await params;
  const t = await getMessages(lang);
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-3xl font-bold">{t.auth.verifyTitle}</h1>
      <Suspense fallback={<p className="mt-6">…</p>}>
        <VerifyBody lang={lang} />
      </Suspense>
      <p className="mt-8">
        <Link href={`/${lang}/sign-in`} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
          {t.auth.useOther}
        </Link>
      </p>
    </div>
  );
}

async function VerifyBody({ lang }: { lang: string }) {
  const t = await getMessages(lang);
  const pending = await readPending();
  if (!pending) redirect(`/${lang}/sign-in?expired=1`);
  return (
    <>
      <p className="mt-3 text-lg">{format(t.auth.verifySentTo, { target: maskTarget(pending) })}</p>
      <div className="card mt-6 p-5 sm:p-6">
        <VerifyForm
          lang={lang}
          copy={{
            codeLabel: t.auth.codeLabel, verify: t.auth.verify, checking: t.auth.checking,
            resend: t.auth.resend, resent: t.auth.resent, errorTitle: t.common.errorSummaryTitle,
          }}
        />
      </div>
    </>
  );
}
