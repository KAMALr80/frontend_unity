import { useQuery } from "@tanstack/react-query";
import api from "@/lib/axios";
import type { ImageVariants } from "@/lib/imageVariants";

export interface Product {
  id: number;
  name: string;
  sku: string;
  /** Other codes the product is sold under (ERP sku_1/sku_2/barcodes); search and ?barcode= match them. */
  barcodes?: string[];
  /** Nested brand object as returned by the API */
  brand?: { id: number; name: string; slug: string } | null;
  /** Nested category object as returned by the API */
  category?: { id: number; name: string; slug: string } | null;
  /** Nested sub-category object (null for most products today). */
  sub_category?: { id: number; name: string; slug: string } | null;
  current_price: number | null;
  sale_price: number | null;
  regular_price: number | null;
  on_sale: boolean;
  in_stock: boolean;
  stock_quantity: number | null;
  prices_visible: boolean;
  image: string | null;
  image_variants?: ImageVariants | null;
  type: "simple" | "grouped";
  parent_id?: number | null;
  children?: Product[];
  description?: string;
  short_description?: string;
  attributes?: Record<string, string>;
  images?: { url: string; is_primary: boolean; variants?: ImageVariants | null }[];
}

export interface ProductsMeta {
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
  from: number;
  to: number;
}

export interface ProductsResponse {
  data: Product[];
  meta: ProductsMeta;
}

export interface ProductsParams {
  category_id?: number | string;
  sub_category_id?: number;
  /** One brand, or several (products of any of them). */
  brand_id?: number | string | number[];
  in_stock?: boolean;
  search?: string;
  sort?: "name_asc" | "price_asc" | "price_desc" | "newest" | "best_selling";
  per_page?: number;
  page?: number;
  ids?: number[];
  /** Only products marked featured in the admin (the "Feature Product" page). */
  featured?: boolean;
  /** Only products ranked as best sellers in the admin (the "Best Sellers" page). */
  best_seller?: boolean;
  /** Only products whose sale price is below the regular price (the "Sale" page); filtered by the server. */
  on_sale?: boolean;
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

export function normalizeProduct(p: Product): Product {
  return {
    ...p,
    current_price: toNum(p.current_price),
    sale_price: toNum(p.sale_price),
    regular_price: toNum(p.regular_price),
    children: p.children?.map(normalizeProduct),
  };
}

export function useProducts(params: ProductsParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery<ProductsResponse>({
    queryKey: ["products", params],
    queryFn: () =>
      api
        .get<ProductsResponse>("/products", {
          params: {
            ...params,
            ids: params.ids?.length ? params.ids.join(",") : undefined,
            // Several brands go as one sorted comma list, so the same choice is always the same request.
            brand_id: Array.isArray(params.brand_id)
              ? params.brand_id.length
                ? [...params.brand_id].sort((a, b) => a - b).join(",")
                : undefined
              : params.brand_id,
            in_stock: params.in_stock ? true : undefined,
            featured: params.featured ? 1 : undefined,
            best_seller: params.best_seller ? 1 : undefined,
            on_sale: params.on_sale ? 1 : undefined,
          },
        })
        .then((r) => ({ ...r.data, data: r.data.data.map(normalizeProduct) })),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    enabled: options.enabled ?? true,
  });
}

/**
 * One product. `initial` is the server-rendered (guest) copy, so the page HTML already holds the product for
 * search engines; it counts as stale at once, so a signed-in buyer's browser re-reads it with their prices.
 */
export function useProduct(id: number | string, initial?: Product | null) {
  return useQuery<Product>({
    queryKey: ["product", id],
    queryFn: () =>
      api.get<Product>(`/products/${id}`).then((r) => normalizeProduct(r.data)),
    enabled: !!id,
    initialData: initial ? normalizeProduct(initial) : undefined,
    initialDataUpdatedAt: 0,
  });
}
