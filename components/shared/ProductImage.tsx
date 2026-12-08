"use client";

/* eslint-disable @next/next/no-img-element -- the API already serves sized WebP variants (immutable cache); a plain srcset skips a second resize hop. */
import Image from "next/image";
import { useState } from "react";
import { imageVariant, variantSrcSet, type ImageVariants } from "@/lib/imageVariants";
import { NoImage } from "@/components/shared/NoImage";

interface ProductImageProps {
  src: string;
  variants?: ImageVariants | null;
  alt: string;
  /** Rendered width of the image, as for next/image (e.g. "(max-width: 639px) 46vw, 14vw"). */
  sizes: string;
  className?: string;
  /** The first, visible image of a page (largest contentful paint). */
  priority?: boolean;
}

/** A thumbnail rendered at a fixed small width ("40px", "80px"): too small for the text of the full picture. */
function isThumbnail(sizes: string): boolean {
  const px = /^(\d+)px$/.exec(sizes.trim());
  return px !== null && Number(px[1]) <= 96;
}

/**
 * Product photo that fills its (relative) parent. With API variants the browser picks the right WebP size
 * straight from the API; without them (unsupported source) next/image optimizes the original.
 * A photo that fails to load (a broken ERP link) shows the store's "no image" picture instead of a broken icon.
 */
export function ProductImage({ src, variants, alt, sizes, className = "", priority = false }: ProductImageProps) {
  // Remembers which src failed, so a new src (another variant, another product) is tried again.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) return <NoImage compact={isThumbnail(sizes)} />;

  const fail = () => setFailedSrc(src);
  const srcSet = variantSrcSet(variants);
  if (srcSet) {
    return (
      <img
        // An image can fail before React hydrates and misses the error event: check once it is attached.
        ref={(el) => {
          if (el && el.complete && el.naturalWidth === 0 && el.currentSrc) fail();
        }}
        src={imageVariant(src, variants, 512) ?? src}
        srcSet={srcSet}
        sizes={sizes}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : undefined}
        onError={fail}
        className={`absolute inset-0 h-full w-full ${className}`}
      />
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} onError={fail} className={className} />;
}
