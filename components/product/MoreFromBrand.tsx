"use client";

import Link from "next/link";
import { useProducts, type Product } from "@/hooks/useProducts";
import { ProductRailView } from "@/components/home/ProductRail";
import { RELATED_LIMIT as SHOWN, otherBrandProducts } from "@/lib/relatedProducts";

/**
 * "More from {brand}" on the product page (client report #9), from the products API (`brand_id`, best sellers
 * first). Cards follow the account's price rules (prices only for approved buyers). No brand: no section.
 */
export function MoreFromBrand({ product }: { product: Product }) {
  const brand = product.brand;
  const { data, isLoading, isError } = useProducts(
    { brand_id: brand?.id, per_page: SHOWN + 2, sort: "best_selling" },
    { enabled: !!brand }
  );

  if (!brand || isError) return null;
  const title = `More from ${brand.name}`;

  if (isLoading) {
    return (
      <section aria-label={title} aria-busy="true" data-more-from-brand="loading" className="mx-auto w-full max-w-[1600px] px-2 pt-6 sm:px-4 lg:px-6">
        <div className="mb-3 border-b border-border pb-2.5">
          <div className="h-5 w-48 animate-pulse bg-muted" />
        </div>
        <div className="flex gap-px overflow-hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-64 w-1/2 shrink-0 animate-pulse bg-muted sm:w-1/3 md:w-1/4 lg:w-1/5 xl:w-1/6" />
          ))}
        </div>
      </section>
    );
  }

  const others = otherBrandProducts(data?.data ?? [], product);
  if (others.length === 0) {
    return (
      <section aria-label={title} data-more-from-brand="empty" className="mx-auto w-full max-w-[1600px] px-2 pt-6 sm:px-4 lg:px-6">
        <h2 className="mb-2 border-b border-border pb-2.5 text-[17px] font-bold uppercase leading-none tracking-[0.06em] text-foreground sm:text-xl">{title}</h2>
        <p className="text-[13px] text-muted-foreground">
          This is the only {brand.name} product in the catalogue right now.{" "}
          <Link href="/shop" className="font-medium text-primary hover:text-primary/80">Browse all products</Link>
        </p>
      </section>
    );
  }

  const total = data?.meta.total ?? 0;
  return (
    <div data-more-from-brand="list">
      <ProductRailView
        title={title}
        products={others}
        action={total > others.length + 1 ? { text: "View all", href: `/brand/${brand.id}` } : undefined}
      />
    </div>
  );
}
