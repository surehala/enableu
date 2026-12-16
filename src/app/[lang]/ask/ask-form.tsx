"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { askForItem } from "./actions";

type Option = { value: string; label: string };
export type AskCopy = {
  errorTitle: string; optional: string; submit: string; sending: string;
  category: string; categoryChoose: string;
  title: string; titleHint: string; details: string; detailsHint: string;
  forWhom: string; age: string; ageAny: string; locality: string;
  urgency: string; term: string; termHint: string; costs: string; rules: string;
};

export function AskForm({ lang, copy, categories, forWhom, ages, localities, urgency, terms, defaultLocality }: {
  lang: string; copy: AskCopy; categories: (Option & { pathway: string })[]; forWhom: Option[]; ages: Option[];
  localities: Option[]; urgency: Option[]; terms: Option[]; defaultLocality?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(askForItem.bind(null, lang), {});
  const v = state.values ?? {};
  const err = state.errors ?? {};
  const opt = (l: string) => `${l} ${copy.optional}`;
  return (
    <form action={action} noValidate>
      <ErrorSummary state={state} title={copy.errorTitle} />
      <Field id="category" label={copy.category} error={err.category}>
        {(d, inv) => (
          <select key={v.category} id="category" name="category" defaultValue={v.category ?? ""} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass}>
            <option value="">{copy.categoryChoose}</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        )}
      </Field>
      <Field id="title" label={copy.title} hint={copy.titleHint} error={err.title}>
        {(d, inv) => <input key={v.title} id="title" name="title" maxLength={90} defaultValue={v.title} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
      </Field>
      <Field id="details" label={opt(copy.details)} hint={copy.detailsHint} error={err.details}>
        {(d, inv) => <textarea key={v.details} id="details" name="details" rows={3} maxLength={1000} defaultValue={v.details} aria-describedby={d} aria-invalid={inv || undefined} className={`${inputClass} py-2`} />}
      </Field>
      <Radios name="forWhom" legend={copy.forWhom} options={forWhom} value={v.forWhom ?? "self"} error={err.forWhom} />
      <Field id="age" label={opt(copy.age)} error={err.age}>
        {(d, inv) => (
          <select key={v.age} id="age" name="age" defaultValue={v.age ?? ""} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass}>
            <option value="">{copy.ageAny}</option>
            {ages.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        )}
      </Field>
      <Field id="locality" label={copy.locality} error={err.locality}>
        {(d, inv) => (
          <select key={v.locality} id="locality" name="locality" defaultValue={v.locality ?? defaultLocality ?? ""} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass}>
            <option value="" />
            {localities.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        )}
      </Field>
      <Radios name="urgency" legend={copy.urgency} options={urgency} value={v.urgency ?? "when_possible"} error={err.urgency} />
      <Radios name="term" legend={opt(copy.term)} hint={copy.termHint} options={terms} value={v.term ?? ""} error={err.term} />
      <label className="mb-5 flex items-start gap-3">
        <input name="costs" type="checkbox" defaultChecked={v.costs === "on"} className="mt-1 size-6 shrink-0 accent-primary" />
        <span>{copy.costs}</span>
      </label>
      <div className="mb-5">
        {err.rules && <p id="rules-error" className="mb-1 font-semibold text-danger">{err.rules}</p>}
        <label className="flex items-start gap-3">
          <input id="rules" name="rules" type="checkbox" className="mt-1 size-6 shrink-0 accent-primary"
            aria-describedby={err.rules ? "rules-error" : undefined} aria-invalid={err.rules ? true : undefined} />
          <span>{copy.rules}</span>
        </label>
      </div>
      <SubmitButton pendingLabel={copy.sending}>{copy.submit}</SubmitButton>
    </form>
  );
}

function Radios({ name, legend, hint, options, value, error }: { name: string; legend: string; hint?: string; options: Option[]; value: string; error?: string }) {
  const ids = [hint ? `${name}-hint` : "", error ? `${name}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className="mb-5" aria-describedby={ids}>
      <legend className="font-semibold">{legend}</legend>
      {hint && <p id={`${name}-hint`} className="mt-1 text-sm text-ink-soft">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-1 font-semibold text-danger">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2" key={value}>
        {options.map((o, i) => (
          <label key={o.value} className="flex min-h-12 items-center gap-2 rounded-full border-2 border-line-soft px-4 has-[:checked]:border-primary has-[:checked]:bg-mint">
            <input type="radio" name={name} value={o.value} id={i === 0 ? name : undefined} defaultChecked={value === o.value} className="size-5 accent-primary" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
