"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { completeProfile } from "./actions";

export type WelcomeCopy = {
  nameLabel: string; nameHint: string; localityLabel: string; localityHint: string; localityPlaceholder: string;
  languageLabel: string; participationLegend: string; roles: Record<string, string>;
  termsLabel: string; updatesLabel: string; readLegal: string; termsLink: string; privacyLink: string; opensNewTab: string; transactionalNote: string; submit: string; saving: string; errorTitle: string;
};

export function WelcomeForm({ lang, next, localities, languages, copy }: {
  lang: string; next: string;
  localities: { id: number; name: string }[];
  languages: { code: string; name: string }[];
  copy: WelcomeCopy;
}) {
  const [state, action] = useActionState<FormState, FormData>(completeProfile.bind(null, lang), {});
  const v = state.values ?? {};
  const roles = new Set((v.roles ?? "").split(","));
  return (
    <form action={action} noValidate>
      <ErrorSummary state={state} title={copy.errorTitle} />
      <input type="hidden" name="next" value={next} />
      <Field id="name" label={copy.nameLabel} hint={copy.nameHint} error={state.errors?.name}>
        {(d, invalid) => (
          <input id="name" name="name" autoComplete="nickname" maxLength={60} defaultValue={v.name}
            aria-describedby={d} aria-invalid={invalid || undefined} required className={inputClass} />
        )}
      </Field>
      <Field id="locality" label={copy.localityLabel} hint={copy.localityHint} error={state.errors?.locality}>
        {(d, invalid) => (
          <select key={v.locality ?? ""} id="locality" name="locality" defaultValue={v.locality ?? ""} aria-describedby={d}
            aria-invalid={invalid || undefined} required className={inputClass}>
            <option value="">{copy.localityPlaceholder}</option>
            {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
      </Field>
      <fieldset className="mb-5">
        <legend className="font-semibold">{copy.languageLabel}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {languages.map((l) => (
            <label key={l.code} lang={l.code} className="flex min-h-11 items-center gap-2 rounded-control border-2 border-line-soft bg-raised px-3 has-checked:border-primary">
              <input type="radio" name="language" value={l.code} defaultChecked={(v.language ?? lang) === l.code} className="size-5 accent-primary" />
              {l.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mb-5">
        <legend className="font-semibold">{copy.participationLegend}</legend>
        <div className="mt-2 flex flex-col gap-2">
          {Object.entries(copy.roles).map(([role, label]) => (
            <label key={role} className="flex min-h-11 items-center gap-3 rounded-control border-2 border-line-soft bg-raised px-3 has-checked:border-primary">
              <input type="checkbox" name="roles" value={role} defaultChecked={roles.has(role)} className="size-5 accent-primary" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mb-5 rounded-card bg-raised p-4">
        <p className="mb-3">
          {copy.readLegal.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
            part === "{terms}" || part === "{privacy}" ? (
              <a key={i} href={`/${lang}/${part === "{terms}" ? "terms" : "privacy"}`} target="_blank" rel="noopener"
                className="font-semibold text-primary underline underline-offset-4">
                {part === "{terms}" ? copy.termsLink : copy.privacyLink}
                <span className="sr-only"> {copy.opensNewTab}</span>
              </a>
            ) : <span key={i}>{part}</span>,
          )}
        </p>
        {state.errors?.terms && <p id="terms-error" className="mb-2 font-semibold text-danger">{state.errors.terms}</p>}
        <label className="flex min-h-11 items-start gap-3">
          <input id="terms" type="checkbox" name="terms" defaultChecked={v.terms === "on"} required
            aria-describedby={state.errors?.terms ? "terms-error" : undefined} aria-invalid={state.errors?.terms ? true : undefined}
            className="mt-1 size-5 shrink-0 accent-primary" />
          <span>{copy.termsLabel}</span>
        </label>
        {/* Optional and unticked by default: marketing needs a separate, explicit opt-in. */}
        <label className="mt-3 flex min-h-11 items-start gap-3">
          <input type="checkbox" name="updates" defaultChecked={v.updates === "on"} className="mt-1 size-5 shrink-0 accent-primary" />
          <span>{copy.updatesLabel}</span>
        </label>
        <p className="mt-3 text-sm text-ink-soft">{copy.transactionalNote}</p>
      </div>
      <SubmitButton pendingLabel={copy.saving}>{copy.submit}</SubmitButton>
    </form>
  );
}
