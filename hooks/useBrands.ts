import { useQuery } from "@tanstack/react-query";
import api from "@/lib/axios";
import { brandFilterParams, type BrandFilter } from "@/lib/brandFilter";

export interface Brand {
  id: number;
  name: string;
  slug: string;
  description?: string;
  image?: string | null;
  location?: string;
  founded_year?: number;
  products_count?: number;
}

/**
 * Active brands. With a category (and sub-category), or on the Featured, Best Sellers or Sale page, only the brands
 * that have products listed there, for the brand filter (client report #6); otherwise every brand.
 */
export function useBrands(filter: BrandFilter = {}) {
  const params = brandFilterParams(filter);
  return useQuery<Brand[]>({
    queryKey: params ? ["brands", params] : ["brands"],
    queryFn: () =>
      api
        .get<{ data: Brand[] }>("/brands", { params })
        .then((r) => (Array.isArray(r.data) ? r.data : r.data.data)),
    staleTime: 10 * 60 * 1000,
  });
}

/** One brand. `initial` is the server-rendered copy (in the page HTML for search engines). */
export function useBrand(id: number | string, initial?: Brand | null) {
  return useQuery<Brand>({
    queryKey: ["brand", id],
    queryFn: () => api.get<Brand>(`/brands/${id}`).then((r) => r.data),
    enabled: !!id,
    initialData: initial ?? undefined,
  });
}
