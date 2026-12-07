/**
 * "Sign in, then finish what I clicked" (client report #8). A guest who clicks Wishlist or Compare is sent to
 * login with returnTo=<this page>?intent=<action>; the page completes the action once after login and removes
 * the parameter from the address bar.
 */
export type AuthIntent = "wishlist" | "compare";

const INTENTS: readonly AuthIntent[] = ["wishlist", "compare"];

/** The login URL that brings the buyer back to `path` and asks it to run `intent`. */
export function loginUrlFor(path: string, intent: AuthIntent): string {
  const url = new URL(path, "http://local");
  url.searchParams.set("intent", intent);
  return `/login?returnTo=${encodeURIComponent(url.pathname + url.search + url.hash)}`;
}

/** The intent in this page's address, if any (not removed). */
export function readIntent(search: string): AuthIntent | null {
  const value = new URLSearchParams(search).get("intent");
  return INTENTS.includes(value as AuthIntent) ? (value as AuthIntent) : null;
}

/** Removes ?intent= from the address bar without a navigation, so a refresh doesn't repeat the action. */
export function clearIntent(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("intent")) return;
  url.searchParams.delete("intent");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
}
