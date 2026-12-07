import { useCallback, useEffect, useRef } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
}

interface FocusTrapOptions {
  /** Called on Escape (e.g. close the dialog). */
  onEscape?: () => void;
  /** Element made `inert` while the trap is active, so the page behind can't be reached (e.g. "#page-top"). */
  inertSelector?: string;
  /** Element to focus first; defaults to the first focusable element in the container. */
  initialFocus?: string;
}

/**
 * Keeps keyboard focus inside a dialog (client report #31). Returns a ref for the dialog element; the trap is
 * on while that element is mounted, so opening the dialog again starts a fresh trap.
 *
 * - Focus moves into the dialog when it opens, and Tab / Shift+Tab cycle through its controls.
 * - Focus can't reach the page behind: it is made `inert` and focus that lands outside is brought back.
 * - Escape calls `onEscape`.
 * - When the dialog closes, focus returns to the element that had it before (the button that opened it).
 */
export function useFocusTrap<T extends HTMLElement>({ onEscape, inertSelector, initialFocus }: FocusTrapOptions = {}) {
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);
  // The element that opened the dialog, and a focus restore that has not run yet. Kept across a detach and
  // re-attach of the same dialog (React's development Strict Mode does that), so the opener is not replaced by a
  // field inside the dialog and the restore does not pull focus out of a dialog that is still open.
  const openerRef = useRef<HTMLElement | null>(null);
  const restoreRef = useRef<number | null>(null);

  return useCallback(
    (container: T | null) => {
      if (!container) return;
      if (restoreRef.current !== null) {
        window.clearTimeout(restoreRef.current);
        restoreRef.current = null;
      }
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (active && active !== document.body && !container.contains(active)) openerRef.current = active;
      const background = inertSelector ? document.querySelector<HTMLElement>(inertSelector) : null;
      const wasInert = background?.inert ?? false;
      if (background && !background.contains(container)) background.inert = true;

      const first = (initialFocus && container.querySelector<HTMLElement>(initialFocus)) || focusables(container)[0] || container;
      if (first === container && !container.hasAttribute("tabindex")) container.tabIndex = -1;
      first.focus();

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape" && onEscapeRef.current) {
          event.preventDefault();
          event.stopPropagation();
          onEscapeRef.current();
          return;
        }
        if (event.key !== "Tab") return;
        const items = focusables(container);
        if (items.length === 0) {
          event.preventDefault();
          container.focus();
          return;
        }
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === firstItem || !container.contains(active))) {
          event.preventDefault();
          lastItem.focus();
        } else if (!event.shiftKey && (active === lastItem || !container.contains(active))) {
          event.preventDefault();
          firstItem.focus();
        }
      };
      // Anything that still moves focus outside (a script, an extension) is sent back in.
      const onFocusIn = (event: FocusEvent) => {
        if (event.target instanceof Node && !container.contains(event.target)) (focusables(container)[0] ?? container).focus();
      };
      document.addEventListener("keydown", onKeyDown, true);
      document.addEventListener("focusin", onFocusIn);

      return () => {
        document.removeEventListener("keydown", onKeyDown, true);
        document.removeEventListener("focusin", onFocusIn);
        if (background) background.inert = wasInert;
        // Back to the opener, after React has finished removing the dialog.
        restoreRef.current = window.setTimeout(() => {
          restoreRef.current = null;
          const opener = openerRef.current;
          openerRef.current = null;
          if (opener?.isConnected) opener.focus({ preventScroll: true });
        }, 0);
      };
    },
    [inertSelector, initialFocus]
  );
}
