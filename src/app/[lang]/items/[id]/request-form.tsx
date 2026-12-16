"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { requestItem } from "./actions";

type Copy = {
  errorTitle: string;
  messageLabel: string;
  messageHint: string;
  rules: string;
  submit: string;
  sending: string;
};

export function RequestForm({ lang, listingId, copy }: { lang: string; listingId: string; copy: Copy }) {
  const [state, action] = useActionState<FormState, FormData>(requestItem.bind(null, lang, listingId), {});
  return (
    <form action={action} noValidate>
      <ErrorSummary state={state} title={copy.errorTitle} />
      <Field id="message" label={copy.messageLabel} hint={copy.messageHint} error={state.errors?.message}>
        {(describedBy, invalid) => (
          <textarea id="message" name="message" rows={4} maxLength={500} defaultValue={state.values?.message}
            aria-describedby={describedBy} aria-invalid={invalid || undefined} className={`${inputClass} py-2`} />
        )}
      </Field>
      <div className="mb-5">
        {state.errors?.rules && <p id="rules-error" className="mb-1 font-semibold text-danger">{state.errors.rules}</p>}
        <label className="flex items-start gap-3">
          <input id="rules" name="rules" type="checkbox" className="mt-1 size-6 shrink-0 accent-primary"
            aria-describedby={state.errors?.rules ? "rules-error" : undefined} aria-invalid={state.errors?.rules ? true : undefined} />
          <span>{copy.rules}</span>
        </label>
      </div>
      <SubmitButton pendingLabel={copy.sending}>{copy.submit}</SubmitButton>
    </form>
  );
}
