/** What the brand filter of a product listing is limited to (client report #6). */
export interface BrandFilter {
  category_id?: number;
  sub_category_id?: number;
  /** The Featured, Best Sellers and Sale pages: only brands with a product on that page. */
  featured?: boolean;
  best_seller?: boolean;
  on_sale?: boolean;
}

/** The `/api/brands` request parameters for a brand filter, or undefined for the full brand list. */
export function brandFilterParams(filter: BrandFilter): Record<string, number> | undefined {
  const params: Record<string, number> = {};
  if (filter.category_id) params.category_id = filter.category_id;
  if (filter.sub_category_id) params.sub_category_id = filter.sub_category_id;
  if (filter.featured) params.featured = 1;
  if (filter.best_seller) params.best_seller = 1;
  if (filter.on_sale) params.on_sale = 1;
  return Object.keys(params).length > 0 ? params : undefined;
}
