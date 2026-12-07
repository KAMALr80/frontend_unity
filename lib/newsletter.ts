import api from "./axios";
import { apiErrorMessage } from "./apiError";

/**
 * Newsletter sign-up (#4). Addresses are stored by the gateway (POST /api/newsletter/subscribe, one row per address,
 * lower-cased) and exported by admins as CSV (Admin → Newsletter). No email-marketing service is involved and no
 * email is sent. Success is shown only once the server confirms it; an address already on the list gets the same
 * answer as a new one.
 */

export const NEWSLETTER_MAX_LENGTH = 254;

// One "@", something before it, a dot in the domain, no spaces: what the API's `email` rule will accept in practice.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export type EmailCheck = { ok: true; email: string } | { ok: false; error: string };

export function checkNewsletterEmail(raw: string): EmailCheck {
  const email = raw.trim();
  if (email === "") return { ok: false, error: "Enter your email address." };
  if (email.length > NEWSLETTER_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "Enter a valid email address, like name@example.com." };
  }
  return { ok: true, email };
}

export type NewsletterResult = { status: "subscribed" } | { status: "error"; message: string };

export const NEWSLETTER_ERROR = "We couldn't sign you up just now. Please try again.";

type Post = (url: string, body: { email: string }) => Promise<{ data?: { status?: string } }>;

/** Sends the address to the gateway. `post` is replaceable for tests. */
export async function subscribeToNewsletter(email: string, post: Post = (url, body) => api.post(url, body)): Promise<NewsletterResult> {
  try {
    const response = await post("/newsletter/subscribe", { email });
    return response.data?.status === "subscribed" ? { status: "subscribed" } : { status: "error", message: NEWSLETTER_ERROR };
  } catch (error) {
    // The server's own words for a rejected address (422) or a storage failure (503); neutral text otherwise.
    const e = error as { response?: { status?: number; data?: { message?: string } } } | null;
    if (e?.response?.status === 503 && e.response.data?.message) return { status: "error", message: e.response.data.message };
    return { status: "error", message: apiErrorMessage(error, NEWSLETTER_ERROR) };
  }
}

export type NewsletterState =
  | { status: "idle" }
  | { status: "invalid"; error: string }
  | { status: "submitting" }
  | { status: "subscribed" }
  | { status: "error"; message: string };

export type NewsletterAction =
  | { type: "invalid"; error: string }
  | { type: "submit" }
  | { type: "result"; result: NewsletterResult }
  | { type: "edit" };

export function newsletterReducer(state: NewsletterState, action: NewsletterAction): NewsletterState {
  switch (action.type) {
    case "invalid":
      return state.status === "submitting" ? state : { status: "invalid", error: action.error };
    case "submit":
      return { status: "submitting" };
    case "result":
      // Only the request in flight may finish; a late answer after the visitor moved on is ignored.
      if (state.status !== "submitting") return state;
      return action.result.status === "error" ? { status: "error", message: action.result.message } : { status: "subscribed" };
    case "edit":
      // Typing clears a field error; a result message stays until the next submit.
      return state.status === "invalid" ? { status: "idle" } : state;
  }
}

/** Runs one submission at a time: a second submit while one is in flight (double click, Enter twice) is dropped. */
export function createSubmitGuard() {
  let busy = false;
  return {
    get busy() {
      return busy;
    },
    async run<T>(task: () => Promise<T>): Promise<T | undefined> {
      if (busy) return undefined;
      busy = true;
      try {
        return await task();
      } finally {
        busy = false;
      }
    },
  };
}
