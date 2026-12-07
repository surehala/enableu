"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Shared state shape returned by server actions used with useActionState. */
export type FormState = {
  /** Field name -> message already translated on the server. */
  errors?: Record<string, string>;
  /** Form-level message (for example "too many attempts"). */
  message?: string;
  /** Echo of submitted values so a no-JavaScript round trip keeps what was typed. */
  values?: Record<string, string>;
};

export function SubmitButton({ children, pendingLabel }: { children: ReactNode; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-disabled={pending}
      className="inline-flex min-h-12 w-full items-center justify-center rounded-control bg-primary px-6 font-semibold text-white hover:bg-primary-strong aria-disabled:opacity-70 sm:w-auto"
      onClick={(e) => {
        if (pending) e.preventDefault();
      }}
    >
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/**
 * Lists every error at the top of the form and takes focus when it appears,
 * so screen reader and keyboard users learn about problems straight away
 * (WCAG 3.3.1 Error Identification, 3.3.3 Error Suggestion).
 */
export function ErrorSummary({ state, title }: { state: FormState; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const fieldErrors = Object.entries(state.errors ?? {});
  const hasErrors = fieldErrors.length > 0 || Boolean(state.message);
  useEffect(() => {
    if (hasErrors) ref.current?.focus();
  }, [state, hasErrors]);
  if (!hasErrors) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="mb-6 rounded-card border-2 border-danger bg-raised p-4"
    >
      <h2 className="font-bold text-danger">{title}</h2>
      <ul className="mt-2 list-disc pl-5">
        {state.message && <li>{state.message}</li>}
        {fieldErrors.map(([field, message]) => (
          <li key={field}>
            <a href={`#${field}`} className="underline underline-offset-4">
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
};

export function Field({ id, label, hint, error, children }: FieldProps) {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div className="mb-5">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-2">{children(ids || undefined, Boolean(error))}</div>
    </div>
  );
}

export const inputClass =
  "block min-h-12 w-full rounded-control border-2 border-line bg-raised px-3 text-lg aria-invalid:border-danger";
