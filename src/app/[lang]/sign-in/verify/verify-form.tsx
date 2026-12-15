"use client";

import { useActionState } from "react";
import { ErrorSummary, Field, SubmitButton, inputClass, type FormState } from "@/components/forms";
import { resendCode, verifyCode } from "../actions";

type Copy = { codeLabel: string; verify: string; checking: string; resend: string; resent: string; errorTitle: string };

export function VerifyForm({ lang, copy }: { lang: string; copy: Copy }) {
  const [state, action] = useActionState<FormState, FormData>(verifyCode.bind(null, lang), {});
  const [resendState, resendAction] = useActionState<FormState>(resendCode.bind(null, lang), {});
  return (
    <>
      <form action={action} noValidate>
        <ErrorSummary state={state} title={copy.errorTitle} />
        <Field id="code" label={copy.codeLabel} error={state.errors?.code}>
          {(describedBy, invalid) => (
            <input
              id="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]*" maxLength={6} aria-describedby={describedBy} aria-invalid={invalid || undefined}
              className={`${inputClass} max-w-48 tracking-[0.3em]`}
            />
          )}
        </Field>
        <SubmitButton pendingLabel={copy.checking}>{copy.verify}</SubmitButton>
      </form>
      <form action={resendAction} className="mt-6">
        <button type="submit" className="min-h-11 font-semibold text-primary underline underline-offset-4">
          {copy.resend}
        </button>
        <p role="status" className="mt-2 text-ink-soft">
          {resendState.values?.resent ? copy.resent : resendState.message}
        </p>
      </form>
    </>
  );
}
