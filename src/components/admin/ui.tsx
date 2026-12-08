import type { ReactNode } from "react";

export function Banner({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const ok = typeof searchParams.ok === "string" ? searchParams.ok : null;
  const error = typeof searchParams.error === "string" ? searchParams.error : null;
  if (error) return <p role="alert" className="mb-4 rounded-card border-2 border-danger bg-raised p-4 font-semibold text-danger">{error}</p>;
  if (ok) return <p role="status" className="mb-4 rounded-card border-2 border-primary bg-raised p-4 font-semibold">{ok}</p>;
  return null;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line-soft bg-raised p-4 ${className}`}>{children}</section>;
}

export function Pathway({ value }: { value: string }) {
  const style = value === "DIRECT" ? "bg-[#d7f0e9] text-primary-strong"
    : value === "REVIEW_REQUIRED" ? "bg-sun-soft text-amber" : "bg-[#f9dcd9] text-danger";
  const label = value === "DIRECT" ? "Direct" : value === "REVIEW_REQUIRED" ? "Review required" : "Referral only";
  return <span className={`inline-block rounded-full px-2 py-0.5 text-sm font-semibold ${style}`}>{label}</span>;
}

export const btn = "inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-4 font-semibold text-white hover:bg-primary-strong";
export const btnOutline = "inline-flex min-h-11 items-center justify-center rounded-control border-2 border-primary px-4 font-semibold text-primary";
export const btnDanger = "inline-flex min-h-11 items-center justify-center rounded-control border-2 border-danger px-4 font-semibold text-danger";
export const input = "block min-h-11 w-full rounded-control border-2 border-line bg-raised px-3";
export const label = "block text-sm font-semibold";

export function hoursSince(iso: string | null): number {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000) : 0;
}

export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}
