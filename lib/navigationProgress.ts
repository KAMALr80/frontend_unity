/**
 * Decides whether a click is a page change inside this site, for the top progress bar (client report #1).
 * Pure so it can be tested without a browser.
 */

export interface ClickInfo {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export interface AnchorInfo {
  /** The anchor's resolved href (`anchor.href`), absolute. */
  href: string;
  /** The `target` attribute, if any. */
  target: string | null;
  /** True when the anchor has a `download` attribute. */
  download: boolean;
}

/** Returns true when following this anchor loads a different page of this site in the same tab. */
export function isInternalNavigation(click: ClickInfo, anchor: AnchorInfo, current: string): boolean {
  // New tab/window, download, or a non-primary button: the page stays where it is.
  if (click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return false;
  if (anchor.download) return false;
  if (anchor.target && anchor.target !== "_self") return false;

  let to: URL;
  let from: URL;
  try {
    to = new URL(anchor.href, current);
    from = new URL(current);
  } catch {
    return false;
  }
  // mailto:, tel:, javascript: and other sites are not page changes here.
  if (to.protocol !== "http:" && to.protocol !== "https:") return false;
  if (to.origin !== from.origin) return false;
  // Same page (possibly a #section): nothing to load.
  return to.pathname !== from.pathname || to.search !== from.search;
}

/** Window event that starts the bar for a navigation not started by a link (e.g. `router.push` after a search). */
export const NAVIGATION_START_EVENT = "unity:navigation-start";

/** Starts the progress bar for a programmatic navigation. Call right before `router.push`. */
export function startNavigationProgress(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NAVIGATION_START_EVENT));
}
