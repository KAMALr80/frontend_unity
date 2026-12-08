/* eslint-disable @next/next/no-img-element -- a tiny static SVG; next/image would add nothing. */

interface NoImageProps {
  /** Icon only, without the "No image available" text: for thumbnails smaller than about 64px. */
  compact?: boolean;
  className?: string;
}

/**
 * The one "no photo" picture of the store (#19), shown wherever a product has no image or its image fails to load.
 * Fills its (relative) parent, like ProductImage. Decorative: the product name is always next to it.
 */
export function NoImage({ compact = false, className = "" }: NoImageProps) {
  return (
    <img
      src={compact ? "/images/no-image-icon.svg" : "/images/no-image.svg"}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      data-no-image=""
      className={`pointer-events-none absolute inset-0 h-full w-full select-none bg-card object-contain ${compact ? "p-[8%]" : "p-[6%]"} ${className}`}
    />
  );
}
