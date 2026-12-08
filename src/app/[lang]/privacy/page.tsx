import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { privacy } from "@/content/legal";

export const metadata: Metadata = { title: "Privacy notice" };

export default async function Page({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  return <LegalPage lang={lang} title="Privacy notice" sections={privacy} />;
}
