"use client";

import { startTransition, useActionState, useState } from "react";
import { ErrorSummary, Field, inputClass, type FormState } from "@/components/forms";
import { PhotoPicker } from "@/components/photo-picker";
import { giveItem } from "./actions";

type Option = { value: string; label: string };
export type GiveCopy = {
  errorTitle: string;
  sections: { about: string; photos: string; handover: string; costs: string; confirm: string };
  category: string; categoryHint: string; categoryChoose: string; referralNote: string; reviewNote: string;
  itemTitle: string; itemTitleHint: string;
  condition: string;
  description: string; descriptionHint: string;
  defects: string; defectsHint: string;
  accessories: string; brand: string; years: string; yearsHint: string;
  ages: string; agesHint: string;
  locality: string; localityHint: string;
  places: string; placesHint: string;
  cost: string; costHint: string; costNote: string; costNoteHint: string;
  ownership: string; rules: string;
  submit: string; sending: string; optional: string;
  photos: { label: string; hint: string; add: string; remove: string; count: string; working: string; unreadable: string; tooMany: string };
};

export function GiveForm({
  lang, copy, categories, conditions, ages, localities, places, defaultLocality,
}: {
  lang: string;
  copy: GiveCopy;
  categories: (Option & { pathway: string })[];
  conditions: Option[];
  ages: Option[];
  localities: Option[];
  places: Option[];
  defaultLocality?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(giveItem.bind(null, lang), {});
  const v = state.values ?? {};
  const err = state.errors ?? {};
  const [category, setCategory] = useState(v.category ?? "");
  const [cost, setCost] = useState(v.cost ?? "0");
  const pathway = categories.find((c) => c.value === category)?.pathway;
  const listOf = (s?: string) => (s ? s.split(",") : undefined);
  const opt = (label: string) => `${label} ${copy.optional}`;

  return (
    <form
      action={action}
      noValidate
      // Submit without React's automatic form reset, so chosen photos and
      // answers stay in place if something needs fixing.
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <ErrorSummary state={state} title={copy.errorTitle} />

      <h2 className="mb-4 text-xl font-bold">{copy.sections.about}</h2>
      <Field id="category" label={copy.category} hint={copy.categoryHint} error={err.category}>
        {(d, inv) => (
          <select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value)}
            aria-describedby={[d, pathway ? "category-note" : ""].filter(Boolean).join(" ") || undefined} aria-invalid={inv || undefined} className={inputClass}>
            <option value="">{copy.categoryChoose}</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        )}
      </Field>
      {pathway && pathway !== "DIRECT" && (
        <p id="category-note" className={`-mt-3 mb-5 rounded-control p-3 ${pathway === "REFERRAL_ONLY" ? "bg-danger-bg" : "bg-amber-bg"}`}>
          {pathway === "REFERRAL_ONLY" ? copy.referralNote : copy.reviewNote}
        </p>
      )}

      <Field id="title" label={copy.itemTitle} hint={copy.itemTitleHint} error={err.title}>
        {(d, inv) => <input id="title" name="title" maxLength={90} defaultValue={v.title} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
      </Field>

      <fieldset className="mb-5" aria-describedby={err.condition ? "condition-error" : undefined}>
        <legend className="font-semibold">{copy.condition}</legend>
        {err.condition && <p id="condition-error" className="mt-1 font-semibold text-danger">{err.condition}</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {conditions.map((c, i) => (
            <label key={c.value} className="flex min-h-12 items-center gap-3 rounded-control border-2 border-line-soft px-3 has-[:checked]:border-primary has-[:checked]:bg-mint">
              <input type="radio" name="condition" value={c.value} id={i === 0 ? "condition" : undefined} defaultChecked={v.condition === c.value} className="size-5 accent-primary" />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field id="description" label={opt(copy.description)} hint={copy.descriptionHint} error={err.description}>
        {(d, inv) => <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={v.description} aria-describedby={d} aria-invalid={inv || undefined} className={`${inputClass} py-2`} />}
      </Field>
      <Field id="defects" label={opt(copy.defects)} hint={copy.defectsHint} error={err.defects}>
        {(d, inv) => <textarea id="defects" name="defects" rows={2} maxLength={1000} defaultValue={v.defects} aria-describedby={d} aria-invalid={inv || undefined} className={`${inputClass} py-2`} />}
      </Field>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field id="brand" label={opt(copy.brand)} error={err.brand}>
          {(d, inv) => <input id="brand" name="brand" maxLength={120} defaultValue={v.brand} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
        </Field>
        <Field id="years" label={opt(copy.years)} hint={copy.yearsHint} error={err.years}>
          {(d, inv) => <input id="years" name="years" type="number" inputMode="decimal" min={0} max={60} step="0.5" defaultValue={v.years} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
        </Field>
      </div>
      <Field id="accessories" label={opt(copy.accessories)} error={err.accessories}>
        {(d, inv) => <input id="accessories" name="accessories" maxLength={500} defaultValue={v.accessories} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
      </Field>
      <CheckGroup name="ages" legend={opt(copy.ages)} hint={copy.agesHint} options={ages} checked={listOf(v.ages)} />

      <h2 className="mb-4 mt-8 text-xl font-bold">{copy.sections.photos}</h2>
      <PhotoPicker copy={copy.photos} error={err.photos} />

      <h2 className="mb-4 mt-8 text-xl font-bold">{copy.sections.handover}</h2>
      <Field id="locality" label={copy.locality} hint={copy.localityHint} error={err.locality}>
        {(d, inv) => (
          <select id="locality" name="locality" defaultValue={v.locality ?? defaultLocality ?? ""} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass}>
            <option value="" />
            {localities.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
        )}
      </Field>
      <CheckGroup name="places" legend={copy.places} hint={copy.placesHint} options={places} error={err.places}
        checked={listOf(v.places) ?? places.map((p) => p.value)} />

      <h2 className="mb-4 mt-8 text-xl font-bold">{copy.sections.costs}</h2>
      <Field id="cost" label={copy.cost} hint={copy.costHint} error={err.cost}>
        {(d, inv) => (
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-lg font-bold">₹</span>
            <input id="cost" name="cost" type="number" inputMode="numeric" min={0} max={500} step={1} value={cost}
              onChange={(e) => setCost(e.target.value)} aria-describedby={d} aria-invalid={inv || undefined} className={`${inputClass} max-w-40`} />
          </div>
        )}
      </Field>
      {Number(cost) > 0 && (
        <Field id="costNote" label={copy.costNote} hint={copy.costNoteHint} error={err.costNote}>
          {(d, inv) => <input id="costNote" name="costNote" maxLength={200} defaultValue={v.costNote} aria-describedby={d} aria-invalid={inv || undefined} className={inputClass} />}
        </Field>
      )}

      <h2 className="mb-4 mt-8 text-xl font-bold">{copy.sections.confirm}</h2>
      <Tick name="ownership" label={copy.ownership} error={err.ownership} checked={v.ownership === "on"} />
      <Tick name="rules" label={copy.rules} error={err.rules} checked={v.rules === "on"} />

      <button type="submit" aria-disabled={pending} className="btn w-full aria-disabled:opacity-70 sm:w-auto">
        {pending ? copy.sending : copy.submit}
      </button>
    </form>
  );
}

function CheckGroup({ name, legend, hint, options, checked, error }: { name: string; legend: string; hint?: string; options: Option[]; checked?: string[]; error?: string }) {
  const ids = [hint ? `${name}-hint` : "", error ? `${name}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className="mb-5" aria-describedby={ids}>
      <legend className="font-semibold">{legend}</legend>
      {hint && <p id={`${name}-hint`} className="mt-1 text-sm text-ink-soft">{hint}</p>}
      {error && <p id={`${name}-error`} className="mt-1 font-semibold text-danger">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o, i) => (
          <label key={o.value} className="flex min-h-12 items-center gap-2 rounded-full border-2 border-line-soft px-4 has-[:checked]:border-primary has-[:checked]:bg-mint">
            <input type="checkbox" name={name} value={o.value} id={i === 0 ? name : undefined} defaultChecked={checked?.includes(o.value)} className="size-5 accent-primary" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Tick({ name, label, error, checked }: { name: string; label: string; error?: string; checked: boolean }) {
  return (
    <div className="mb-5">
      {error && <p id={`${name}-error`} className="mb-1 font-semibold text-danger">{error}</p>}
      <label className="flex items-start gap-3">
        <input id={name} name={name} type="checkbox" defaultChecked={checked} className="mt-1 size-6 shrink-0 accent-primary"
          aria-describedby={error ? `${name}-error` : undefined} aria-invalid={error ? true : undefined} />
        <span>{label}</span>
      </label>
    </div>
  );
}
