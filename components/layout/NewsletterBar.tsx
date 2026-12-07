"use client";

import { useReducer, useRef, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";
import { useSiteConfig } from "@/context/SiteConfigContext";
import { useToast } from "@/components/shared/Toast";
import {
  NEWSLETTER_ERROR,
  NEWSLETTER_MAX_LENGTH,
  checkNewsletterEmail,
  createSubmitGuard,
  newsletterReducer,
  subscribeToNewsletter,
  type NewsletterResult,
} from "@/lib/newsletter";

/**
 * Newsletter sign-up band at the top of the footer. Text comes from the site settings.
 *
 * #4: the address is checked here, then stored by the gateway (`subscribeToNewsletter` in lib/newsletter.ts).
 * Success is shown only once the server confirms it: as a toast at the top of the screen (visible however far the
 * visitor has scrolled; it is also what screen readers announce) and as a line under the field. Admins see and
 * export the list in Admin → Newsletter, and can hide the band (Admin → Homepage → newsletter).
 */
export function NewsletterBar() {
  const { site } = useSiteConfig();
  const toast = useToast();
  const [state, dispatch] = useReducer(newsletterReducer, { status: "idle" });
  const guard = useRef(createSubmitGuard());
  const inputRef = useRef<HTMLInputElement>(null);

  if (!site.newsletter_enabled || !site.newsletter_title) return null;

  const submitting = state.status === "submitting";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guard.current.busy) return;
    const check = checkNewsletterEmail(inputRef.current?.value ?? "");
    if (!check.ok) {
      dispatch({ type: "invalid", error: check.error });
      inputRef.current?.focus();
      return;
    }
    dispatch({ type: "submit" });
    await guard.current.run(async () => {
      let result: NewsletterResult;
      try {
        result = await subscribeToNewsletter(check.email);
      } catch {
        result = { status: "error", message: NEWSLETTER_ERROR };
      }
      dispatch({ type: "result", result });
      if (result.status === "subscribed") {
        if (inputRef.current) inputRef.current.value = "";
        toast.success("Thank you, you're subscribed.");
      } else {
        toast.error(result.message);
      }
    });
  }

  const fieldError = state.status === "invalid" ? state.error : null;

  return (
    <section className="border-b border-white/10 bg-black px-4 py-5 sm:px-8" aria-label={site.newsletter_title}>
      <div className="mx-auto flex max-w-[1600px] flex-col items-stretch gap-4 md:flex-row md:items-start md:justify-between md:gap-10">
        <div className="flex shrink-0 items-center gap-3 text-white md:min-h-11">
          <Send size={20} strokeWidth={1.6} className="text-gold" aria-hidden="true" />
          <h2 className="text-sm font-bold sm:text-base">{site.newsletter_title}</h2>
        </div>
        <div className="w-full max-w-2xl">
          <form
            noValidate
            data-newsletter-form
            aria-busy={submitting}
            className={`flex w-full overflow-hidden bg-white focus-within:ring-2 ${fieldError ? "ring-2 ring-red-400 focus-within:ring-red-400" : "focus-within:ring-gold/60"}`}
            onSubmit={onSubmit}
          >
            <label htmlFor="newsletter-email" className="sr-only">Email address</label>
            <input
              ref={inputRef}
              id="newsletter-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={NEWSLETTER_MAX_LENGTH}
              placeholder={site.newsletter_placeholder}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "newsletter-email-error" : "newsletter-status"}
              onChange={() => dispatch({ type: "edit" })}
              className="h-11 min-w-0 flex-1 bg-transparent px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-w-24 shrink-0 items-center justify-center gap-2 bg-gold px-5 text-xs font-bold uppercase text-gold-foreground transition hover:brightness-95 disabled:opacity-70"
            >
              {submitting && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
              {site.newsletter_button_text}
            </button>
          </form>
          {fieldError && (
            <p id="newsletter-email-error" role="alert" className="mt-2 text-xs font-medium text-red-300">
              {fieldError}
            </p>
          )}
          {/* Not a live region: the toast is what gets announced, so it is not read twice. */}
          <p id="newsletter-status" data-newsletter-status={state.status} className={`text-xs leading-relaxed empty:hidden [&:not(:empty)]:mt-2 ${state.status === "error" ? "font-medium text-red-300" : "text-white/80"}`}>
            {state.status === "submitting" && "Signing you up…"}
            {state.status === "subscribed" && "Thank you, you're subscribed."}
            {state.status === "error" && state.message}
          </p>
        </div>
      </div>
    </section>
  );
}
