"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useId, useMemo, useRef, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import type { ActionState } from "@/lib/action";
import { useToast } from "./Toast";
import { Alert, Spinner } from "./States";
import { buttonClass, type ButtonVariant, type ButtonSize } from "./Button";
import { useLocale, useTranslator } from "@/components/layout/Preferences";
import { localizeState } from "@/lib/i18n/messages";

/** Action results carry bilingual message tokens; this renders them in the current language. */
export function useLocalizedState(state: ActionState): ActionState {
  const locale = useLocale();
  return useMemo(() => localizeState(state, locale), [state, locale]);
}

/** Moves keyboard focus to the first invalid control after a failed submit (WCAG 3.3.1). */
export function focusFirstInvalid(form: HTMLElement | null) {
  requestAnimationFrame(() => {
    const el = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (el) { el.focus(); return; }
    form?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  });
}

const FormCtx = createContext<ActionState>({});
export const useFormState = () => useContext(FormCtx);
/** Lets custom forms (e.g. the wizard) feed state to Field/SearchSelect/FileInput. */
export const FormCtxProvider = FormCtx.Provider;
const PendingCtx = createContext(false);
export const PendingProvider = PendingCtx.Provider;

/**
 * Submits through startTransition instead of <form action>, so React does not
 * reset the fields (and selected files) when the server returns a validation error.
 * The clicked button's name/value (e.g. intent=submit) is preserved.
 */
export function submitWith(dispatch: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(fd));
  };
}

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/**
 * Form bound to a server action. Shows a summary error, passes field errors
 * to <Field>, and on success shows a toast and optionally navigates.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
  id,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
  id?: string;
}) {
  const [rawState, formAction, pending] = useActionState(action, {});
  const state = useLocalizedState(rawState);
  const router = useRouter();
  const toast = useToast();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!rawState.ok && (rawState.error || rawState.fieldErrors)) focusFirstInvalid(ref.current);
  }, [rawState]);
  useEffect(() => {
    if (!state.ok) return;
    if (state.redirectTo) {
      if (state.message) sessionStorage.setItem("ensaf_toast", JSON.stringify({ message: state.message, tone: "success" }));
      // push alone fetches fresh server data for the target route; an extra refresh
      // here races with layouts that redirect (e.g. (auth) for signed-in users).
      router.push(state.redirectTo);
      return;
    }
    if (state.message) toast(state.message, "success");
    if (resetOnSuccess) ref.current?.reset();
    onSuccess?.();
    router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawState]);
  return (
    <FormCtx.Provider value={state}>
     <PendingCtx.Provider value={pending}>
      <form ref={ref} id={id} onSubmit={submitWith(formAction)} noValidate className={className}>
        {state.error && (
          <Alert tone="danger" className="mb-4 focus:outline-none" tabIndex={-1}>
            {state.error}
          </Alert>
        )}
        {children}
      </form>
     </PendingCtx.Provider>
    </FormCtx.Provider>
  );
}

export function SubmitButton({ children, variant = "primary", size = "md", className, pendingText, ...rest }: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; pendingText?: string }) {
  const status = useFormStatus();
  const translate = useTranslator();
  const pending = useContext(PendingCtx) || status.pending;
  return (
    <button type="submit" {...rest} disabled={pending || rest.disabled} aria-busy={pending} className={buttonClass(variant, size, className)}>
      {pending && <Spinner />}
      {pending ? pendingText ?? translate("جارٍ الحفظ…", "Saving…") : children}
    </button>
  );
}

const control =
  "block w-full rounded-md border bg-surface px-3 text-sm text-ink-900 placeholder:text-ink-400 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-600/25 disabled:bg-canvas disabled:text-ink-500";
const controlState = (err?: string) => (err ? "border-danger-600 focus:border-danger-600" : "border-line-strong hover:border-ink-300 focus:border-brand-600");

type FieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: (p: { id: string; name: string; error?: string; defaultValue?: string; describedBy?: string; className: string }) => ReactNode;
};

export function Field({ name, label, hint, required, className, children }: FieldProps) {
  const state = useFormState();
  const id = useId();
  const error = state.fieldErrors?.[name];
  // Only reference what is on screen: the hint is replaced by the error while one is shown.
  const hintId = hint && !error ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-800">
        {label}
        {required && <span className="ms-0.5 text-danger-600" aria-hidden>*</span>}
      </label>
      {children({
        id,
        name,
        error,
        defaultValue: state.values?.[name],
        describedBy: [hintId, errId].filter(Boolean).join(" ") || undefined,
        className: cn(control, controlState(error)),
      })}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-ink-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="mt-1.5 text-xs font-medium text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}

type InputFieldProps = Omit<ComponentProps<"input">, "name" | "children"> & { name: string; label: string; hint?: ReactNode; wrapperClass?: string; ltr?: boolean };
export function TextField({ name, label, hint, required, wrapperClass, ltr, defaultValue, ...rest }: InputFieldProps) {
  return (
    <Field name={name} label={label} hint={hint} required={required} className={wrapperClass}>
      {(f) => (
        <input
          id={f.id}
          name={f.name}
          aria-invalid={!!f.error}
          aria-describedby={f.describedBy}
          aria-required={required}
          defaultValue={f.defaultValue ?? (defaultValue as string | undefined)}
          className={cn(f.className, "h-10", ltr && "text-left [direction:ltr]")}
          {...rest}
        />
      )}
    </Field>
  );
}

type TextareaFieldProps = Omit<ComponentProps<"textarea">, "name"> & { name: string; label: string; hint?: ReactNode; wrapperClass?: string };
export function TextareaField({ name, label, hint, required, wrapperClass, defaultValue, rows = 4, ...rest }: TextareaFieldProps) {
  return (
    <Field name={name} label={label} hint={hint} required={required} className={wrapperClass}>
      {(f) => (
        <textarea
          id={f.id}
          name={f.name}
          rows={rows}
          // Free text can be Arabic or English whatever the interface language: align it with its own content.
          dir="auto"
          aria-invalid={!!f.error}
          aria-describedby={f.describedBy}
          aria-required={required}
          defaultValue={f.defaultValue ?? (defaultValue as string | undefined)}
          className={cn(f.className, "py-2.5 leading-relaxed")}
          {...rest}
        />
      )}
    </Field>
  );
}

type SelectFieldProps = Omit<ComponentProps<"select">, "name"> & {
  name: string;
  label: string;
  hint?: ReactNode;
  wrapperClass?: string;
  options: { value: string | number; label: string }[];
  placeholder?: string;
};
export function SelectField({ name, label, hint, required, wrapperClass, options, placeholder, defaultValue, ...rest }: SelectFieldProps) {
  const translate = useTranslator();
  placeholder ??= translate("اختر…", "Select…");
  return (
    <Field name={name} label={label} hint={hint} required={required} className={wrapperClass}>
      {(f) => (
        <select
          id={f.id}
          name={f.name}
          aria-invalid={!!f.error}
          aria-describedby={f.describedBy}
          aria-required={required}
          defaultValue={f.defaultValue ?? (defaultValue as string | undefined) ?? ""}
          className={cn(f.className, "h-10 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2366717d%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:12px] bg-[left_0.75rem_center] bg-no-repeat pe-3 ps-8")}
          {...rest}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function CheckboxField({ name, label, required, defaultChecked }: { name: string; label: ReactNode; required?: boolean; defaultChecked?: boolean }) {
  const state = useFormState();
  const error = state.fieldErrors?.[name];
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-800">
        <input id={id} type="checkbox" name={name} defaultChecked={defaultChecked} aria-invalid={!!error} aria-required={required} aria-describedby={error ? `${id}-err` : undefined} className="mt-0.5 size-4 shrink-0 rounded border-line-strong accent-brand-700" />
        <span className="leading-relaxed">{label}</span>
      </label>
      {error && <p id={`${id}-err`} className="ms-6.5 mt-1 text-xs font-medium text-danger-600">{error}</p>}
    </div>
  );
}

export const controlClass = cn(control, "border-line-strong hover:border-ink-300 focus:border-brand-600");
