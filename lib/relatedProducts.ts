import type { Product } from "@/hooks/useProducts";

/** Cards shown in "More from {brand}" (client report #9). */
export const RELATED_LIMIT = 12;

/** The other products of a brand: drops the product on the page (and its group, for a variation) and repeats. */
export function otherBrandProducts(products: Product[], current: Pick<Product, "id" | "parent_id">, limit = RELATED_LIMIT): Product[] {
  const exclude = new Set([current.id, current.parent_id].filter((id): id is number => typeof id === "number"));
  const seen = new Set<number>();
  return products
    .filter((p) => {
      if (exclude.has(p.id) || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    })
    .slice(0, limit);
}
