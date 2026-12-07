"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { X, SlidersHorizontal, LayoutList, LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProductTable } from "@/components/shared/ProductTable";
import { ProductGrid } from "@/components/shared/ProductGrid";
import { Pagination } from "@/components/shared/Pagination";
import { CartBar } from "@/components/shared/CartBar";
import { useProducts, type ProductsParams } from "@/hooks/useProducts";
import { useCart } from "@/context/CartContext";
import { useBrands } from "@/hooks/useBrands";
import { useCategories, type Category } from "@/hooks/useCategories";
import { useHydrated } from "@/hooks/useHydrated";
import type { BreadcrumbItem } from "@/components/shared/Breadcrumb";
import { useToast } from "@/components/shared/Toast";
import { addedMessage, confirmCartChange } from "@/lib/cartFeedback";
import {
  clearFiltersQuery,
  hrefFor,
  readFilters,
  setParamQuery,
  toggleBrandQuery,
  toggleCategoryQuery,
} from "@/lib/browseFilters";

const SORT_OPTIONS = [
  // "name_asc" used to be labelled "Bestselling" although it sorts A–Z; best selling is its own rank-based sort now.
  { value: "best_selling", label: "Best selling" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price ↑" },
  { value: "price_desc", label: "Price ↓" },
] as const;

interface BrowseLayoutProps {
  categoryId?: number;
  categoryName?: string;
  brandId?: number;
  /** Sub-categories passed from category pages (rendered as pills) */
  subCategories?: Category[];
  crumbs?: BreadcrumbItem[];
  title?: string;
  /** Heading level of the page header; 2 when the page has its own H1 above the listing. */
  headingLevel?: 1 | 2;
  defaultSort?: ProductsParams["sort"];
  saleOnly?: boolean;
  /** Only products marked featured in the admin. */
  featuredOnly?: boolean;
  /** Only products ranked as best sellers in the admin. */
  bestSellerOnly?: boolean;
  showDiscountPct?: boolean;
}

const VIEW_KEY = "fastweb_view";
const noopSubscribe = () => () => {};

function readSavedView(): "list" | "grid" {
  try {
    return localStorage.getItem(VIEW_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

export function BrowseLayout({
  categoryId,
  categoryName,
  brandId,
  subCategories = [],
  crumbs,
  title,
  headingLevel,
  defaultSort = "name_asc",
  saleOnly = false,
  featuredOnly = false,
  bestSellerOnly = false,
  showDiscountPct = false,
}: BrowseLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL-driven state (lib/browseFilters.ts): a link, a reload and Back / Forward show the same list.
  const urlSort = searchParams.get("sort");
  const sort = SORT_OPTIONS.some((o) => o.value === urlSort) ? (urlSort as ProductsParams["sort"]) : defaultSort;
  const { page, inStock, brandIds: activeBrandIds, subCatId, catId: urlCatId, search } = readFilters(searchParams);
  // Sidebar-driven category selection (only used when categoryId prop is not set)
  const catId = categoryId ? undefined : urlCatId;
  // The category the list (and its brand filter) is narrowed to.
  const effectiveCatId = categoryId ?? catId;

  // Local state
  const [qtyMap, setQtyMap] = useState<Record<number, number>>({});
  const [brandSearch, setBrandSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // The remembered list/grid choice is read after hydration (the server always renders "list"); a click overrides it.
  const savedView = useSyncExternalStore(noopSubscribe, readSavedView, () => "list" as const);
  const [chosenView, setChosenView] = useState<"list" | "grid" | null>(null);
  const view = chosenView ?? savedView;

  const { addItem } = useCart();
  const toast = useToast();

  useEffect(() => {
    if (!filtersOpen) return;
    const previous = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFiltersOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [filtersOpen]);

  function switchView(v: "list" | "grid") {
    setChosenView(v);
    setQtyMap({});
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Storage blocked (private mode): the choice just is not remembered.
    }
  }

  // ── URL helpers ────────────────────────────────────────────────────────────

  // Filter changes keep the scroll position (the list updates in place); a new page scrolls to the top.
  function go(query: string, { scroll = false } = {}) {
    router.push(hrefFor(pathname, query), { scroll });
  }

  const current = () => new URLSearchParams(searchParams.toString());

  function setParam(key: string, value: string | null) {
    go(setParamQuery(current(), key, value), { scroll: key === "page" });
  }

  function toggleBrand(id: number) {
    go(toggleBrandQuery(current(), id));
  }

  function toggleCategory(id: number) {
    go(toggleCategoryQuery(current(), id));
  }

  /** Removes the filters; the search text and the sort order stay. */
  function clearAll() {
    go(clearFiltersQuery(current()));
  }

  // ── Data ───────────────────────────────────────────────────────────────────

  // Brands that have products in the chosen category (and sub-category) and, on the Featured, Best Sellers and Sale
  // pages, on that page; every brand otherwise.
  const brandsQuery = useBrands({
    category_id: effectiveCatId,
    sub_category_id: effectiveCatId ? subCatId : undefined,
    featured: featuredOnly,
    best_seller: bestSellerOnly,
    on_sale: saleOnly,
  });
  const categoriesQuery = useCategories();
  // These lists come from queries the nav menu may already have loaded; they are drawn once hydration is done,
  // so the server HTML and the first client render always match.
  const hydrated = useHydrated();
  const brandList = hydrated ? brandsQuery.data : undefined;
  const brandsLoading = !hydrated || brandsQuery.isLoading;
  const allCategories = hydrated ? categoriesQuery.data : undefined;

  // Sub-categories: on a category page they come from the page, elsewhere from the category chosen in the sidebar.
  // Only those with products are offered (the API counts them), so an empty one never leads to an empty list.
  const activeSidebarCat = !categoryId
    ? (allCategories ?? []).find((c) => c.id === catId)
    : null;
  const knownSubCats: Category[] = categoryId ? subCategories : (activeSidebarCat?.children ?? []);
  const sidebarSubCats = knownSubCats.filter((sc) => (sc.products_count ?? 0) > 0);

  const params: ProductsParams = {
    category_id: effectiveCatId,
    sub_category_id: effectiveCatId ? subCatId : undefined,
    brand_id: activeBrandIds.length > 0 ? activeBrandIds : undefined,
    in_stock: inStock || undefined,
    search: search || undefined,
    sort,
    page,
    per_page: 48,
  };
  if (brandId) params.brand_id = brandId;
  if (featuredOnly) params.featured = true;
  if (bestSellerOnly) params.best_seller = true;
  // Filtered by the server: the list, its count and its pages are the sale products only. (It used to filter one
  // page of the whole catalogue in the browser, on a flag only approved buyers receive, so it was always empty.)
  if (saleOnly) params.on_sale = true;

  const { data, isLoading, isFetching, isPlaceholderData } = useProducts(params);
  // The previous list stays on screen (dimmed) while the new one loads.
  const updating = isFetching && isPlaceholderData;

  const products = data?.data ?? [];

  const meta = data?.meta;

  // A page past the end (an old link, or fewer results after a change) goes to the last page that exists.
  const lastPage = !updating && meta ? Math.max(1, meta.last_page) : null;
  useEffect(() => {
    if (lastPage !== null && page > lastPage) {
      router.replace(hrefFor(pathname, setParamQuery(new URLSearchParams(searchParams.toString()), "page", lastPage > 1 ? String(lastPage) : null)), { scroll: false });
    }
  }, [lastPage, page, pathname, router, searchParams]);

  // Names for chosen brands: from the brand list, or from the products shown when the list doesn't have them.
  const brandName = (id: number) =>
    brandList?.find((b) => b.id === id)?.name ?? products.find((p) => p.brand?.id === id)?.brand?.name ?? `Brand ${id}`;

  // Chosen brands stay in the list (to un-tick) even when the current category has no products of theirs.
  const shownBrands = [
    ...activeBrandIds.filter((id) => !brandList?.some((b) => b.id === id)).map((id) => ({ id, name: brandName(id) })),
    ...(brandList ?? []),
  ];
  const filteredBrands = brandSearch.trim()
    ? shownBrands.filter((b) => b.name.toLowerCase().includes(brandSearch.toLowerCase().trim()))
    : shownBrands;
  const activeFilterCount =
    (inStock ? 1 : 0) +
    activeBrandIds.length +
    (!categoryId && catId ? 1 : 0) +
    (subCatId ? 1 : 0);

  // ── Cart ───────────────────────────────────────────────────────────────────

  const handleAddToCart = async () => {
    const chosen = products.filter((p) => (qtyMap[p.id] ?? 0) > 0 && p.in_stock);
    if (chosen.length === 0) return;
    setQtyMap({});
    const results = await Promise.all(
      chosen.map((p) =>
        addItem(
          {
            product_id: p.id,
            name: p.name,
            sku: p.sku,
            image: p.image,
            price: p.current_price ?? p.sale_price ?? 0,
            parent_id: p.parent_id,
            parent_name: null,
          },
          qtyMap[p.id]
        )
      )
    );
    const added = chosen.filter((_, index) => results[index].ok).map((p) => p.name);
    const failed = results.find((result) => !result.ok);
    if (added.length > 0) confirmCartChange(toast, { ok: true, notices: results.flatMap((result) => result.notices ?? []) }, addedMessage(added));
    if (failed) confirmCartChange(toast, failed, "");
  };

  const selectedCount = Object.values(qtyMap).filter((q) => q > 0).length;

  const pageTitle = search
    ? `Results for “${search}”`
    : title ?? categoryName ?? (brandId ? "Brand" : "All Products");
  const metaStr = meta
    ? `${meta.total.toLocaleString()} SKUs${meta.from && meta.to ? ` · ${meta.from}–${meta.to}` : ""}`
    : " "; // keeps the header line reserved until the first page of results arrives

  // Chip label helpers
  const activeCatName = !categoryId
    ? (allCategories ?? []).find((c) => c.id === catId)?.name
    : undefined;
  const activeSubCatName = knownSubCats.find((sc) => sc.id === subCatId)?.name;

  return (
    <div className="min-h-screen bg-muted/30 pb-28 text-foreground md:pb-20">
      <PageHeader
        crumbs={
          crumbs ?? [
            { label: "Shop", href: "/shop" },
            ...(categoryName ? [{ label: categoryName }] : []),
          ]
        }
        title={pageTitle}
        meta={metaStr}
        headingLevel={headingLevel}
      />

      {/* Sub-category pills — category pages only */}
      {categoryId !== undefined && sidebarSubCats.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-3 md:px-6 lg:px-8">
          <button
            onClick={() => setParam("sub_cat", null)}
            className={`rounded-md border px-3 py-1 text-[11.5px] font-medium transition-colors ${
              !subCatId
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-accent"
            }`}
          >
            All
          </button>
          {sidebarSubCats.map((sc) => (
            <button
              key={sc.id}
              onClick={() => setParam("sub_cat", String(sc.id))}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-[11.5px] font-medium transition-colors ${
                subCatId === sc.id
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-foreground hover:border-primary/50 hover:bg-accent"
              }`}
            >
              {sc.name}
              {sc.products_count !== undefined && (
                <span className="font-mono text-[9.5px] opacity-60">{sc.products_count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      <div className="flex px-4 md:px-6 lg:px-8 pt-4 gap-6 max-w-[1600px] mx-auto">
        {filtersOpen && (
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setFiltersOpen(false)}
            className="fixed inset-0 z-[55] bg-black/50 lg:hidden"
          />
        )}
        {/* ── Filters sidebar (drawer below lg) ─────────────── */}
        <aside
          data-filters
          className={`fixed inset-y-0 left-0 z-[60] w-[min(86vw,320px)] overflow-y-auto bg-background p-5 text-[12.5px] transition-transform duration-200 lg:static lg:z-auto lg:w-[220px] lg:shrink-0 lg:translate-x-0 lg:self-start lg:overflow-visible lg:rounded-lg lg:border lg:border-border lg:bg-card lg:p-4 lg:shadow-sm ${
            filtersOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
          }`}
        >
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
              <SlidersHorizontal size={11} />
              FILTERS{activeFilterCount > 0 && ` · ${activeFilterCount}`}
            </span>
            <div className="flex items-center gap-3">
              {activeFilterCount > 0 && (
                <button
                  onClick={clearAll}
                  className="text-[11px] font-medium text-primary transition-colors hover:text-primary/80"
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="rounded-md p-1 text-foreground transition-colors hover:bg-accent lg:hidden"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* In stock */}
          <div className="mb-4 border-b border-border pb-4">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
              Stock
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setParam("in_stock", e.target.checked ? "true" : null)}
                className="h-4 w-4 accent-primary"
              />
              <span>In stock now</span>
            </label>
          </div>

          {/* Brand filter */}
          {!brandId && (
            <div data-filter="brand" className="mb-4 border-b border-border pb-4">
              <div className="mb-2 flex justify-between text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                <span>Brand</span>
                {activeBrandIds.length > 0 && (
                  <span className="font-normal text-muted-foreground">{activeBrandIds.length} selected</span>
                )}
              </div>
              <input
                type="text"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Search brands…"
                className="mb-2 h-8 w-full rounded-md border border-input bg-background px-2 text-[11.5px] text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
              />
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {brandsLoading && shownBrands.length === 0 ? (
                  <p className="text-[11.5px] text-muted-foreground">Loading brands…</p>
                ) : filteredBrands.length === 0 ? (
                  <p className="text-[11.5px] text-muted-foreground">
                    {brandSearch.trim() ? "No brands match" : effectiveCatId ? "No brands in this category" : "No brands found"}
                  </p>
                ) : (
                  filteredBrands.map((b) => (
                    <label key={b.id} className="flex min-h-7 items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeBrandIds.includes(b.id)}
                        onChange={() => toggleBrand(b.id)}
                        className="h-4 w-4 shrink-0 accent-primary"
                      />
                      <span className="truncate text-[12px] text-foreground">{b.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Category filter — hidden on fixed category pages */}
          {!categoryId && (
            <div data-filter="category" className="mb-4 border-b border-border pb-4">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                Category
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {(allCategories ?? []).slice().sort((a, b) => a.name.localeCompare(b.name)).map((cat) => (
                  <label key={cat.id} className="flex min-h-7 items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catId === cat.id}
                      onChange={() => toggleCategory(cat.id)}
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="truncate text-[12px] text-foreground">{cat.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Sub-category filter — shown when parent has children */}
          {sidebarSubCats.length > 0 && (
            <div data-filter="subcategory" className="mb-4 border-b border-border pb-4">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground">
                Sub-category
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {sidebarSubCats.map((sc) => (
                  <label key={sc.id} className="flex min-h-7 items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={subCatId === sc.id}
                      onChange={() =>
                        setParam("sub_cat", subCatId === sc.id ? null : String(sc.id))
                      }
                      className="h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="truncate text-[12px] text-foreground">{sc.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Phones and tablets: the drawer covers the list, so say how many products the filters leave. */}
          <div className="sticky bottom-0 -mx-5 -mb-5 border-t border-border bg-background p-4 lg:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="h-10 w-full rounded-md bg-primary text-[11px] font-medium uppercase tracking-[0.08em] text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              {updating || !meta ? "Show products" : `Show ${meta.total.toLocaleString()} product${meta.total === 1 ? "" : "s"}`}
            </button>
          </div>
        </aside>

        {/* ── Main: toolbar + table + pagination ─────────── */}
        {/* The page already has a <main> (SiteLayout); this is the product results region. */}
        <section aria-label="Products" className="flex-1 min-w-0">
          <div className="mb-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border border-border bg-card px-3 py-2.5 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
              {/* Always rendered with a fixed minimum width so the toolbar does not re-wrap when the first results arrive. */}
              <span className="inline-block min-w-[9.5rem]">
                {meta ? (
                  <>
                    <span className="text-foreground">{meta.total.toLocaleString()} SKUs</span>
                    {meta.from && meta.to && ` · ${meta.from}–${meta.to}`}
                  </>
                ) : " "}
              </span>
              {search && (
                <button
                  onClick={() => setParam("search", null)}
                  aria-label={`Clear search “${search}”`}
                  className="flex max-w-[16rem] items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-normal normal-case tracking-normal text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  <span className="truncate">Search: {search}</span> <X size={10} className="shrink-0" />
                </button>
              )}
              {inStock && (
                <button
                  onClick={() => setParam("in_stock", null)}
                  className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-normal normal-case tracking-normal text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  In stock <X size={10} />
                </button>
              )}
              {activeBrandIds.map((bid) => {
                return (
                  <button
                    key={bid}
                    onClick={() => toggleBrand(bid)}
                    aria-label={`Remove brand filter ${brandName(bid)}`}
                    className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-normal normal-case tracking-normal text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                  >
                    {brandName(bid)} <X size={10} />
                  </button>
                );
              })}
              {!categoryId && catId && (
                <button
                  onClick={() => toggleCategory(catId)}
                  className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-normal normal-case tracking-normal text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  {activeCatName ?? catId} <X size={10} />
                </button>
              )}
              {subCatId && (
                <button
                  onClick={() => setParam("sub_cat", null)}
                  className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10.5px] font-normal normal-case tracking-normal text-foreground transition-colors hover:border-primary/50 hover:bg-accent"
                >
                  {activeSubCatName ?? subCatId} <X size={10} />
                </button>
              )}
            </div>

            {/* One row on every screen: Filters (phones/tablets), list/grid toggle and a compact sort select. */}
            <div className="flex w-full flex-nowrap items-center gap-2 sm:w-auto sm:gap-3">
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-[10.5px] font-medium uppercase tracking-[0.06em] text-foreground transition-colors hover:border-primary/50 hover:bg-accent lg:hidden"
              >
                <SlidersHorizontal size={13} />
                Filters{activeFilterCount > 0 && ` · ${activeFilterCount}`}
              </button>
              <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-border bg-background shadow-xs">
                <button
                  onClick={() => switchView("list")}
                  title="List view"
                  aria-label="List view"
                  aria-pressed={view === "list"}
                  className={`px-2.5 py-2 lg:px-2 lg:py-1.5 transition-colors ${
                    view === "list"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <LayoutList size={13} />
                </button>
                <button
                  onClick={() => switchView("grid")}
                  title="Grid view"
                  aria-label="Grid view"
                  aria-pressed={view === "grid"}
                  className={`border-l border-border px-2.5 py-2 transition-colors lg:px-2 lg:py-1.5 ${
                    view === "grid"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <LayoutGrid size={13} />
                </button>
              </div>

              <select
                aria-label="Sort products"
                title="Sort products"
                value={sort}
                onChange={(e) => setParam("sort", e.target.value)}
                className="ml-auto h-9 w-auto min-w-0 max-w-[10.5rem] rounded-md border border-input bg-background px-2 text-[11.5px] text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20 sm:ml-0 lg:h-7"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div aria-busy={updating || undefined} className={`transition-opacity ${updating ? "opacity-60" : ""}`}>
          {view === "grid" ? (
            <ProductGrid
              products={products}
              showBrand={!brandId}
              showDiscountPct={showDiscountPct}
              loading={isLoading}
              onQtyChange={setQtyMap}
            />
          ) : (
            <ProductTable
              products={products}
              showBrand={!brandId}
              showDiscountPct={showDiscountPct}
              loading={isLoading}
              onQtyChange={setQtyMap}
            />
          )}
          </div>

          {meta && meta.last_page > 1 && (
            <div className="flex justify-center mt-6">
              <Pagination
                currentPage={meta.current_page}
                lastPage={meta.last_page}
                onPageChange={(p) => setParam("page", String(p))}
              />
            </div>
          )}
        </section>
      </div>

      <CartBar
        onAddToCart={selectedCount > 0 ? () => void handleAddToCart() : undefined}
        selectedCount={selectedCount}
      />
    </div>
  );
}
