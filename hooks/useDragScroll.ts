import { useCallback, type RefObject } from "react";

/** Movement (px) before a press counts as a drag rather than a click. */
const DRAG_THRESHOLD_PX = 6;

/**
 * Click-and-drag scrolling with a mouse for a horizontal scroll-snap track (client report #28).
 *
 * Only mouse pointers are handled: touch swipes and trackpad/wheel scrolling keep the browser's native
 * behaviour. While dragging, snapping and smooth scrolling are paused so the track follows the mouse, text is
 * not selected and links/images are not picked up by the browser's own drag and drop; on release the track
 * settles on the nearest card. A press that moved is not a click, so dragging never opens a product.
 */
export function attachDragScroll(track: HTMLElement): () => void {
  let startX = 0;
  let startScroll = 0;
  let pressed = false;
  let dragged = false;
  /** Clicks until this time end a drag (the click fires right after the release, only if it was on the track). */
  let suppressClicksUntil = 0;

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (track.scrollWidth <= track.clientWidth) return; // nothing to scroll
    pressed = true;
    dragged = false;
    startX = event.clientX;
    startScroll = track.scrollLeft;
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!pressed) return;
    const dx = event.clientX - startX;
    if (!dragged) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      dragged = true;
      track.dataset.dragging = "true";
      track.style.scrollSnapType = "none";
      track.style.scrollBehavior = "auto";
    }
    event.preventDefault();
    track.scrollLeft = startScroll - dx;
  };

  const onPointerUp = () => {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    pressed = false;
    if (!dragged) return;
    dragged = false;
    suppressClicksUntil = Date.now() + 400;
    // Settle on the nearest card, then hand snapping back to the browser.
    const left = track.getBoundingClientRect().left;
    let target = track.scrollLeft;
    let best = Infinity;
    for (const child of Array.from(track.children) as HTMLElement[]) {
      const offset = child.getBoundingClientRect().left - left + track.scrollLeft;
      const distance = Math.abs(offset - track.scrollLeft);
      if (distance < best) {
        best = distance;
        target = offset;
      }
    }
    track.style.scrollBehavior = "";
    track.scrollTo({ left: target, behavior: "smooth" });
    window.setTimeout(() => {
      track.style.scrollSnapType = "";
      delete track.dataset.dragging;
    }, 350);
  };

  // The click that ends a drag must not open the card under the mouse (nor start the page-change bar).
  const onClickCapture = (event: MouseEvent) => {
    if (Date.now() > suppressClicksUntil) return;
    suppressClicksUntil = 0;
    event.preventDefault();
    event.stopPropagation();
  };

  // Links and images are draggable by default; the browser's drag and drop would take over the mouse.
  const onDragStart = (event: DragEvent) => event.preventDefault();

  track.addEventListener("pointerdown", onPointerDown);
  track.addEventListener("click", onClickCapture, true);
  track.addEventListener("dragstart", onDragStart);
  return () => {
    onPointerUp();
    track.removeEventListener("pointerdown", onPointerDown);
    track.removeEventListener("click", onClickCapture, true);
    track.removeEventListener("dragstart", onDragStart);
  };
}

/**
 * Ref callback that turns on mouse drag scrolling for the element and keeps `trackRef` pointing at it, so the
 * component's own arrows and dots keep working. Usage: `<div ref={useDragScroll(trackRef)} …>`.
 */
export function useDragScroll<T extends HTMLElement>(trackRef: RefObject<T | null>) {
  return useCallback(
    (node: T | null) => {
      trackRef.current = node;
      if (!node) return;
      const detach = attachDragScroll(node);
      return () => {
        detach();
        trackRef.current = null;
      };
    },
    [trackRef]
  );
}
