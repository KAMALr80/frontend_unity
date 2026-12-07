/**
 * The product-list filters kept in the URL (client report #6), so a link, a reload and Back / Forward all show
 * the same list. Brands are repeated `brand_id` params (`?brand_id=3&brand_id=7`, as links already use);
 * `cat` is the category chosen in the sidebar, `sub_cat` a sub-category of it.
 */

/** Most brands that can be chosen at once (the API's limit). */
export const MAX_BRANDS = 50;

const FILTER_KEYS = ["brand_id", "cat", "sub_cat", "in_stock", "page"] as const;

function positiveId(value: string | null | undefined): number | undefined {
  if (!value || !/^\d{1,15}$/.test(value.trim())) return undefined;
  const id = Number(value);
  return id > 0 ? id : undefined;
}

/** Chosen brand ids: sorted, distinct, valid only (a comma list inside one param is accepted too). */
export function brandIdsFrom(params: URLSearchParams): number[] {
  const ids = params
    .getAll("brand_id")
    .flatMap((value) => value.split(","))
    .map((value) => positiveId(value))
    .filter((id): id is number => id !== undefined);
  return [...new Set(ids)].sort((a, b) => a - b).slice(0, MAX_BRANDS);
}

export interface BrowseFilters {
  page: number;
  inStock: boolean;
  brandIds: number[];
  catId?: number;
  subCatId?: number;
  search: string;
}

export function readFilters(params: URLSearchParams): BrowseFilters {
  return {
    page: positiveId(params.get("page")) ?? 1,
    inStock: params.get("in_stock") === "true",
    brandIds: brandIdsFrom(params),
    catId: positiveId(params.get("cat")),
    subCatId: positiveId(params.get("sub_cat")),
    search: (params.get("search") ?? "").trim(),
  };
}

function withBrands(params: URLSearchParams, ids: number[]): URLSearchParams {
  params.delete("brand_id");
  for (const id of [...new Set(ids)].sort((a, b) => a - b)) params.append("brand_id", String(id));
  return params;
}

/** Query string for `pathname?…`; any filter change goes back to page 1. */
function finish(params: URLSearchParams, keepPage = false): string {
  if (!keepPage) params.delete("page");
  return params.toString();
}

export function toggleBrandQuery(current: URLSearchParams, id: number): string {
  const ids = brandIdsFrom(current);
  const next = ids.includes(id) ? ids.filter((b) => b !== id) : [...ids, id].slice(0, MAX_BRANDS);
  return finish(withBrands(new URLSearchParams(current), next));
}

/**
 * Chooses or clears the sidebar category. Its sub-category and the chosen brands go with it: brands are listed
 * per category, and keeping brands of the old one would usually show an empty list.
 */
export function toggleCategoryQuery(current: URLSearchParams, id: number): string {
  const params = new URLSearchParams(current);
  const same = positiveId(params.get("cat")) === id;
  params.delete("sub_cat");
  params.delete("brand_id");
  if (same) params.delete("cat");
  else params.set("cat", String(id));
  return finish(params);
}

/** Sets or clears one simple param (`in_stock`, `sub_cat`, `sort`, `search`, `page`). */
export function setParamQuery(current: URLSearchParams, key: string, value: string | null): string {
  const params = new URLSearchParams(current);
  if (value === null) params.delete(key);
  else params.set(key, value);
  return finish(params, key === "page");
}

/** Removes every filter but keeps the search text and the sort order. */
export function clearFiltersQuery(current: URLSearchParams): string {
  const params = new URLSearchParams(current);
  for (const key of FILTER_KEYS) params.delete(key);
  return params.toString();
}

export function hrefFor(pathname: string, query: string): string {
  return query ? `${pathname}?${query}` : pathname;
}
