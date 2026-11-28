"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Magnetic } from "@/components/ui/Magnetic";
import {
  LIMITS,
  charCount,
  validateContact,
  validateField,
  type ContactField,
  type FieldErrors,
} from "@/lib/contact/validate";

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "error"; reason: "rate" | "unavailable" | "network" };

const FIELDS: ContactField[] = ["name", "email", "message"];

const EMPTY = { name: "", email: "", message: "" };


const subscribeNever = () => () => {};

export function ContactForm({ email }: { email: string }) {
  const formId = useId();
  // false during SSR and hydration, true once the client has taken over.
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const mountedAt = useRef(0);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const fieldElement = (field: ContactField) =>
    field === "name" ? nameRef.current : field === "email" ? emailRef.current : messageRef.current;
  const honeypotRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);

  useEffect(() => {
    if (status.kind === "sent") successRef.current?.focus();
  }, [status.kind]);

  const ids = (field: ContactField) => ({
    input: `${formId}-${field}`,
    error: `${formId}-${field}-error`,
    hint: `${formId}-${field}-hint`,
  });

  const update = (field: ContactField, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    // Once a field has been visited, re-validate as the visitor types so errors clear promptly.
    if (touched[field]) setErrors((e) => ({ ...e, [field]: validateField(field, value) }));
  };

  const blur = (field: ContactField) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors((e) => ({ ...e, [field]: validateField(field, values[field]) }));
  };

  const focusFirstInvalid = (fieldErrors: FieldErrors) => {
    const first = FIELDS.find((f) => fieldErrors[f]);
    if (first) fieldElement(first)?.focus();
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;

    const result = validateContact(values);
    setTouched({ name: true, email: true, message: true });
    if (!result.ok) {
      setErrors(result.errors);
      focusFirstInvalid(result.errors);
      return;
    }
    setErrors({});
    setStatus({ kind: "sending" });

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...result.data,
          website: honeypotRef.current?.value ?? "",
          elapsedMs: Math.round(performance.now() - mountedAt.current),
        }),
      });

      if (response.ok) {
        setStatus({ kind: "sent" });
        setValues(EMPTY);
        setTouched({});
        return;
      }
      if (response.status === 422) {
        const data = (await response.json().catch(() => null)) as { fields?: FieldErrors } | null;
        const fieldErrors = data?.fields ?? {};
        setErrors(fieldErrors);
        setStatus({ kind: "idle" });
        focusFirstInvalid(fieldErrors);
        return;
      }
      if (response.status === 429) {
        setStatus({ kind: "error", reason: "rate" });
        return;
      }
      setStatus({ kind: "error", reason: "unavailable" });
    } catch {
      setStatus({ kind: "error", reason: "network" });
    }
  }

  const reset = () => {
    setStatus({ kind: "idle" });
    mountedAt.current = performance.now();
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  if (status.kind === "sent") {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        className="contact-success rounded-2xl border border-line p-8 outline-none sm:p-10"
      >
        <p className="label-mono flex items-center gap-2 text-pass">
          <span aria-hidden="true">✓</span> Delivered
        </p>
        <p className="mt-4 text-h3">Thanks. Your message is on its way.</p>
        <p className="mt-3 text-mute">I&rsquo;ll reply to the address you gave.</p>
        <button type="button" onClick={reset} className="btn btn-ghost mt-8">
          Send another
        </button>
      </div>
    );
  }

  const sending = status.kind === "sending";
  const messageLength = charCount(values.message);

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      method="post"
      aria-describedby={`${formId}-status`}
      className="contact-form relative"
    >
      <noscript>
        <p className="mb-8 text-mute">
          The form needs JavaScript. You can email me directly at{" "}
          <a href={`mailto:${email}`} className="text-paper underline">
            {email}
          </a>
          .
        </p>
      </noscript>

      <p id={`${formId}-required`} className="data-mono mb-8 text-faint">
        <span aria-hidden="true" className="text-signal">
          *
        </span>{" "}
        All fields are required.
      </p>

      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2">
        <Field
          label="Name"
          ids={ids("name")}
          error={errors.name}
          input={
            <input
              ref={nameRef}
              id={ids("name").input}
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={LIMITS.name.max * 2 /* UTF-16 units; exact limit is validated in code points */}
              value={values.name}
              onChange={(e) => update("name", e.target.value)}
              onBlur={() => blur("name")}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? ids("name").error : undefined}
              className="contact-input"
            />
          }
        />
        <Field
          label="Email"
          ids={ids("email")}
          error={errors.email}
          input={
            <input
              ref={emailRef}
              id={ids("email").input}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              required
              maxLength={LIMITS.email.max}
              value={values.email}
              onChange={(e) => update("email", e.target.value)}
              onBlur={() => blur("email")}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? ids("email").error : undefined}
              className="contact-input"
            />
          }
        />
        <div className="sm:col-span-2">
          <Field
            label="Message"
            ids={ids("message")}
            error={errors.message}
            hint={
              <span id={ids("message").hint} className="data-mono text-faint">
                <span className="sr-only">Character count: </span>
                {messageLength.toLocaleString("en-US")} / {LIMITS.message.max.toLocaleString("en-US")}
              </span>
            }
            input={
              <textarea
                ref={messageRef}
                id={ids("message").input}
                name="message"
                required
                rows={6}
                maxLength={LIMITS.message.max * 2 /* UTF-16 units; exact limit is validated in code points */}
                value={values.message}
                onChange={(e) => update("message", e.target.value)}
                onBlur={() => blur("message")}
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={[errors.message ? ids("message").error : "", ids("message").hint]
                  .filter(Boolean)
                  .join(" ")}
                className="contact-input contact-textarea"
              />
            }
          />
        </div>
      </div>

      {/* Honeypot: invisible to people and assistive tech, tempting to naive bots. Named "website"
          because browser address autofill doesn't target URL fields (it does fill "company"). */}
      <div aria-hidden="true" className="contact-hp">
        <label htmlFor={`${formId}-website`}>Website</label>
        <input
          ref={honeypotRef}
          id={`${formId}-website`}
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          defaultValue=""
        />
      </div>

      <div className="mt-12 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <Magnetic>
          {/* Disabled until hydrated: a native submit before then would post urlencoded data
              the endpoint rejects, losing the message (implicit submission is blocked too). */}
          <button
            type="submit"
            className="btn btn-primary"
            aria-busy={sending || undefined}
            disabled={sending || !hydrated}
          >
            {sending ? "Sending…" : "Send message"}
            <span aria-hidden="true">{sending ? "" : "→"}</span>
          </button>
        </Magnetic>
        <div id={`${formId}-status`} role="status" aria-live="polite" className="min-h-6 text-[0.95rem]">
          {status.kind === "error" && status.reason === "rate" && (
            <p className="text-fail">
              Too many messages from your connection. Please try again in a few minutes, or email{" "}
              <a href={`mailto:${email}`} className="text-paper underline underline-offset-4">
                {email}
              </a>
              .
            </p>
          )}
          {status.kind === "error" && status.reason !== "rate" && (
            <p className="text-fail">
              The form is unavailable right now. Email me at{" "}
              <a href={`mailto:${email}`} className="text-paper underline underline-offset-4">
                {email}
              </a>
              .
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  ids,
  error,
  input,
  hint,
}: {
  label: string;
  ids: { input: string; error: string };
  error?: string;
  input: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="contact-field" data-invalid={error ? "true" : undefined}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <label htmlFor={ids.input} className="label-mono text-mute">
          {label}
          <span aria-hidden="true" className="text-signal">
            {" "}
            *
          </span>
        </label>
        {hint}
      </div>
      {input}
      <p id={ids.error} className="contact-error data-mono mt-2 min-h-5 text-fail" aria-live="off">
        {error ? (
          <>
            <span aria-hidden="true">× </span>
            {error}
          </>
        ) : null}
      </p>
    </div>
  );
}
