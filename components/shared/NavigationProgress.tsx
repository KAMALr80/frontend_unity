"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NAVIGATION_START_EVENT, isInternalNavigation } from "@/lib/navigationProgress";

/** The bar never stays up longer than this, e.g. when a navigation was cancelled or failed. */
const MAX_DURATION_MS = 12_000;
const TRICKLE_MS = 200;

/**
 * Thin bar at the top of the window while the next page loads (client report #1).
 *
 * The App Router has no global "navigation started" event, so the bar starts on a click on an internal link,
 * on browser back/forward, or on `startNavigationProgress()`; it finishes when the pathname or query changes.
 * It ignores new-tab clicks, downloads, other sites, mailto/tel and same-page #links, and a click that another
 * handler stopped (e.g. the end of a carousel drag). A safety timeout ends it if no page change follows.
 */
export function NavigationProgress() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const active = useRef(false);
  const trickle = useRef<ReturnType<typeof setInterval> | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** pathname + query of the page on screen, to tell a real back/forward from a #hash change. */
  const currentKey = useRef<string | null>(null);

  const clearTimers = useCallback(() => {
    if (trickle.current) clearInterval(trickle.current);
    if (safety.current) clearTimeout(safety.current);
    if (hide.current) clearTimeout(hide.current);
    trickle.current = safety.current = hide.current = null;
  }, []);

  const finish = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    clearTimers();
    setProgress(1);
    hide.current = setTimeout(() => {
      setVisible(false);
      hide.current = setTimeout(() => setProgress(0), 300);
    }, 200);
  }, [clearTimers]);

  const start = useCallback(() => {
    // A second click while loading keeps the same bar running; the safety timeout restarts.
    if (safety.current) clearTimeout(safety.current);
    safety.current = setTimeout(finish, MAX_DURATION_MS);
    if (active.current) return;
    active.current = true;
    if (hide.current) clearTimeout(hide.current);
    hide.current = null;
    setVisible(true);
    setProgress(0.08);
    // Creeps towards 90% and never reaches the end on its own.
    trickle.current = setInterval(() => setProgress((p) => p + (0.9 - p) * 0.1), TRICKLE_MS);
  }, [finish]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const navigates = isInternalNavigation(
        event,
        { href: anchor.href, target: anchor.getAttribute("target"), download: anchor.hasAttribute("download") },
        window.location.href
      );
      if (navigates) start();
    };
    const onPopState = () => {
      const key = window.location.pathname + window.location.search;
      if (currentKey.current !== null && key !== currentKey.current) start();
    };
    // Bubble phase on window: runs after the page's own handlers, so a click they stopped never gets here.
    window.addEventListener("click", onClick);
    window.addEventListener("popstate", onPopState);
    window.addEventListener(NAVIGATION_START_EVENT, start);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener(NAVIGATION_START_EVENT, start);
    };
  }, [start]);

  useEffect(() => clearTimers, [clearTimers]);

  const onRouteChange = useCallback((key: string) => {
    const changed = currentKey.current !== null && currentKey.current !== key;
    currentKey.current = key;
    if (changed) finish();
  }, [finish]);

  return (
    <>
      {/* useSearchParams needs a Suspense boundary so static pages still prerender. */}
      <Suspense fallback={null}>
        <RouteWatcher onChange={onRouteChange} />
      </Suspense>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-[3px]" data-navigation-progress={visible ? "active" : "idle"}>
        <div
          className="h-full origin-left bg-gold transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `scaleX(${progress})`, opacity: visible ? 1 : 0 }}
        />
      </div>
    </>
  );
}

function RouteWatcher({ onChange }: { onChange: (key: string) => void }) {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? "";
  // Report the address bar's own form, which is what the back/forward check compares against.
  useEffect(() => onChange(window.location.pathname + window.location.search), [pathname, search, onChange]);
  return null;
}
