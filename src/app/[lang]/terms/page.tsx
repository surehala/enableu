import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { terms } from "@/content/legal";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default async function Page({ params }: PageProps<"/[lang]/terms">) {
  const { lang } = await params;
  return <LegalPage lang={lang} title="Terms and Conditions" sections={terms} />;
}
