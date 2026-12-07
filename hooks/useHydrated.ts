import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False while React hydrates the server HTML, true afterwards (and on every client-side render).
 *
 * Use it for markup built from data that another component may already have loaded in the browser. A part of
 * the page inside Suspense can hydrate later than the rest; if a shared query (for example the categories the
 * nav menu loads) has finished by then, it would render a list the server HTML did not have.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
