"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";

/** Shown once the visitor has scrolled this far (about one screen on most devices). */
const SHOW_AFTER_PX = 600;

/**
 * Page controls the button must never sit on top of. A floating button takes every tap in its square, so covering
 * one of these (a row's "+" in the shop list, a card's "−" in the grid view) would turn "add one" into "scroll to
 * top". The footer's newsletter form counts too: its "Sign up" button reaches the right edge on phones. Links
 * are left out: they are text the visitor can tap elsewhere.
 */
const PAGE_CONTROLS = ':is(main, [data-newsletter-form]) :is(button, input, select, textarea, [role="button"])';
/** Clearance kept around the button when looking for controls under it. */
const CLEARANCE_PX = 4;

type Side = "right" | "left";

/** True when a visible page control lies under the horizontal span [left, right] at the button's height. */
function coversControl(left: number, right: number, top: number, bottom: number): boolean {
  for (const el of document.querySelectorAll<HTMLElement>(PAGE_CONTROLS)) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (r.left < right + CLEARANCE_PX && r.right > left - CLEARANCE_PX && r.top < bottom + CLEARANCE_PX && r.bottom > top - CLEARANCE_PX) return true;
  }
  return false;
}

/**
 * Back to top (client report #27). Hidden at the top of the page, appears after scrolling down, sits above the
 * fixed cart bar (it follows `--cart-bar-height`, set by CartBar) and below the header and mobile menu (z-30 <
 * nav z-40). Smooth scroll unless the visitor prefers reduced motion; keyboard focus moves to the top of the
 * page so the next Tab starts from the header instead of a button that just disappeared.
 *
 * It normally sits bottom-right. On narrow screens the page's own controls reach the edges (the shop list's
 * quantity column on the right, the grid cards' steppers on the left), so while a control is under it the button
 * moves to the other corner, and stays there until that corner is taken too. If both corners are taken it steps
 * aside (hidden, not clickable) until one is free, so it never takes a tap meant for the page.
 */
export function BackToTop({ targetId }: { targetId: string }) {
  const [visible, setVisible] = useState(false);
  const [side, setSide] = useState<Side>("right");
  const [blocked, setBlocked] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sideRef = useRef<Side>("right");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const show = window.scrollY > SHOW_AFTER_PX;
      setVisible(show);
      const button = buttonRef.current;
      if (!show || !button) {
        // Start from the usual corner the next time it appears.
        sideRef.current = "right";
        setSide("right");
        setBlocked(false);
        return;
      }
      // The two corners mirror each other (right-3 / left-3, sm:right-5 / sm:left-5), so one measurement gives both.
      // Its resting place, not getBoundingClientRect(): while hidden it is shifted down (translate-y-2) and that
      // shifted box would miss a control just above it, so it would reappear a few pixels over that control.
      // offset* ignore transforms, and a fixed element's offsets are relative to the viewport.
      const r = {
        left: button.offsetLeft,
        right: button.offsetLeft + button.offsetWidth,
        top: button.offsetTop,
        bottom: button.offsetTop + button.offsetHeight,
      };
      const width = document.documentElement.clientWidth;
      const spans: Record<Side, [number, number]> =
        sideRef.current === "right"
          ? { right: [r.left, r.right], left: [width - r.right, width - r.left] }
          : { left: [r.left, r.right], right: [width - r.right, width - r.left] };
      const current = sideRef.current;
      const other: Side = current === "right" ? "left" : "right";
      let next: Side = current;
      let isBlocked = false;
      if (coversControl(...spans[current], r.top, r.bottom)) {
        if (coversControl(...spans[other], r.top, r.bottom)) isBlocked = true;
        else next = other;
      }
      sideRef.current = next;
      setSide(next);
      setBlocked(isBlocked);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Content can move under the button without a scroll: variants expanded, results loaded, grid/list switched,
    // or the cart bar appearing (which lifts the button).
    const main = document.querySelector("main");
    const resize = new ResizeObserver(schedule);
    if (main) resize.observe(main);
    const rootStyle = new MutationObserver(schedule);
    rootStyle.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      resize.disconnect();
      rootStyle.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(targetId)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const shown = visible && !blocked;

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toTop}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={shown ? 0 : -1}
      aria-hidden={!shown}
      data-back-to-top={shown ? "visible" : "hidden"}
      data-back-to-top-side={side}
      style={{ bottom: "calc(var(--cart-bar-height, 0px) + 1rem)" }}
      className={`fixed z-30 grid h-11 w-11 place-items-center border border-gold/60 bg-black text-gold shadow-lg transition-[opacity,transform] duration-200 hover:bg-gold hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold motion-reduce:transition-none ${
        side === "right" ? "right-3 sm:right-5" : "left-3 sm:left-5"
      } ${shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
    >
      <ArrowUp size={18} aria-hidden="true" />
    </button>
  );
}
