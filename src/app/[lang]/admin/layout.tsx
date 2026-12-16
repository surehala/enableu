import { redirect } from "next/navigation";
import Link from "next/link";

// The coordinator console is English-only during the pilot (documented in
// docs/architecture.md). Other language URLs redirect so the page language
// always matches its content (WCAG 3.1.1).
const NAV = [
  ["", "Overview"],
  ["/listings", "Review queue"],
  ["/people", "Held records"],
  ["/requests", "Requests and handovers"],
  ["/reports", "Reports"],
  ["/categories", "Categories and switches"],
  ["/audit", "Audit log"],
  ["/time", "Time log"],
] as const;

export default async function AdminLayout({ children, params }: LayoutProps<"/[lang]/admin">) {
  const { lang } = await params;
  if (lang !== "en") redirect("/en/admin");
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <p className="text-sm font-semibold text-amber">Coordinator console · staff only</p>
      <nav aria-label="Console" className="mt-3 border-b border-line-soft pb-3">
        <ul className="flex flex-wrap gap-2">
          {NAV.map(([href, label]) => (
            <li key={href}>
              <Link href={`/en/admin${href}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-line-soft bg-raised px-4 font-semibold hover:border-primary aria-[current=page]:border-primary aria-[current=page]:bg-mint">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-6">{children}</div>
    </div>
  );
}
