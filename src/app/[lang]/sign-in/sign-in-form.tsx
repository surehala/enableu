"use client";

import { useActionState, useState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { sendCode } from "./actions";

type Copy = {
  methodLegend: string; methodPhone: string; methodEmail: string;
  phoneLabel: string; phoneHint: string; emailLabel: string;
  sendCode: string; sending: string; phoneUnavailable: string; errorTitle: string;
};

export function SignInForm({ lang, next, phoneEnabled, copy }: {
  lang: string; next: string; phoneEnabled: boolean; copy: Copy;
}) {
  const [state, action] = useActionState<FormState, FormData>(sendCode.bind(null, lang), {});
  const initialMethod = state.values?.method ?? (phoneEnabled ? "phone" : "email");
  const [method, setMethod] = useState(initialMethod);

  return (
    <form action={action} noValidate>
      <ErrorSummary state={state} title={copy.errorTitle} />
      <input type="hidden" name="next" value={next} />
      <fieldset className="mb-5">
        <legend className="font-semibold">{copy.methodLegend}</legend>
        {!phoneEnabled && <p className="mt-1 text-sm text-ink-soft">{copy.phoneUnavailable}</p>}
        <div className="mt-2 flex flex-col gap-2">
          {(["phone", "email"] as const).map((m) => (
            <label key={m} className="flex min-h-11 items-center gap-3 rounded-control border-2 border-line-soft bg-raised px-3 has-checked:border-primary">
              <input
                type="radio"
                name="method"
                value={m}
                checked={method === m}
                disabled={m === "phone" && !phoneEnabled}
                onChange={() => setMethod(m)}
                className="size-5 accent-primary"
              />
              {m === "phone" ? copy.methodPhone : copy.methodEmail}
            </label>
          ))}
        </div>
      </fieldset>

      {/* Both fields stay in the HTML so the form still works without JavaScript. */}
      <div hidden={method !== "phone"}>
        <Field id="phone" label={copy.phoneLabel} hint={copy.phoneHint} error={state.errors?.phone}>
          {(describedBy, invalid) => (
            <div className="flex items-stretch gap-2">
              <span aria-hidden="true" className="inline-flex items-center rounded-control border-2 border-line-soft px-3 text-lg">+91</span>
              <input
                id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national"
                defaultValue={state.values?.phone} aria-describedby={describedBy} aria-invalid={invalid || undefined}
                className={inputClass}
              />
            </div>
          )}
        </Field>
      </div>
      <div hidden={method !== "email"}>
        <Field id="email" label={copy.emailLabel} error={state.errors?.email}>
          {(describedBy, invalid) => (
            <input
              id="email" name="email" type="email" autoComplete="email" spellCheck={false}
              defaultValue={state.values?.email} aria-describedby={describedBy} aria-invalid={invalid || undefined}
              className={inputClass}
            />
          )}
        </Field>
      </div>
      <SubmitButton pendingLabel={copy.sending}>{copy.sendCode}</SubmitButton>
    </form>
  );
}
