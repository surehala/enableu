"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { signInWithTestPassword } from "./actions";

type Copy = { emailLabel: string; passwordLabel: string; submit: string; checking: string; errorTitle: string };

export function TestPasswordForm({ lang, next, copy }: { lang: string; next: string; copy: Copy }) {
  const [state, action] = useActionState<FormState, FormData>(signInWithTestPassword.bind(null, lang), {});
  return (
    <form action={action} noValidate>
      <ErrorSummary state={state} title={copy.errorTitle} />
      <input type="hidden" name="next" value={next} />
      <Field id="test-email" label={copy.emailLabel} error={state.errors?.email}>
        {(describedBy, invalid) => (
          <input id="test-email" name="email" type="email" autoComplete="username" spellCheck={false}
            defaultValue={state.values?.email} aria-describedby={describedBy} aria-invalid={invalid || undefined} className={inputClass} />
        )}
      </Field>
      <Field id="test-password" label={copy.passwordLabel} error={state.errors?.password}>
        {(describedBy, invalid) => (
          <input id="test-password" name="password" type="password" autoComplete="current-password"
            aria-describedby={describedBy} aria-invalid={invalid || undefined} className={inputClass} />
        )}
      </Field>
      <SubmitButton pendingLabel={copy.checking}>{copy.submit}</SubmitButton>
    </form>
  );
}
