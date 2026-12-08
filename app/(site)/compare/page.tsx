"use client";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { GitCompare, X } from "lucide-react";
import api from "@/lib/axios";
import { useRequireAuth } from "@/components/auth/withAuth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProductImage } from "@/components/shared/ProductImage";
import { NoImage } from "@/components/shared/NoImage";
import { StockDot } from "@/components/shared/StockDot";
import { useToast } from "@/components/shared/Toast";
import { useCompare } from "@/hooks/useCompare";
import { normalizeProduct, type Product } from "@/hooks/useProducts";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const TH = "sticky left-0 z-10 w-32 min-w-32 border-b border-r border-border bg-muted/60 px-3 py-2.5 text-left align-top text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground";
const TD = "min-w-44 border-b border-border px-3 py-2.5 align-top text-[12.5px] text-foreground";

function price(product: Product) {
  if (!product.prices_visible || product.current_price === null) return "—";
  return money.format(Number(product.current_price));
}

/** Side by side view of the compare list (client report #8). The products are re-read so prices and stock are current. */
function CompareTable() {
  const { isLoading: authLoading } = useRequireAuth();
  const compare = useCompare();
  const toast = useToast();
  const results = useQueries({
    queries: compare.ids.map((id) => ({
      queryKey: ["product", String(id)],
      queryFn: () => api.get<Product>(`/products/${id}`).then((r) => normalizeProduct(r.data)),
    })),
  });

  if (authLoading) return <div className="h-52 animate-pulse rounded-lg border border-border bg-card" />;

  if (compare.ids.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-card px-4 text-center shadow-sm">
        <GitCompare size={32} className="text-muted-foreground" />
        <p className="text-[13px] text-muted-foreground">No products to compare yet. Use “Compare” on a product page to add up to {compare.max}.</p>
        <Link href="/shop" className="inline-flex min-h-10 items-center bg-primary px-5 text-[12px] font-semibold uppercase tracking-[0.06em] text-primary-foreground no-underline transition-colors hover:bg-primary/90">
          Browse products
        </Link>
      </div>
    );
  }

  const products = results.map((r) => r.data);
  const attributeNames = [...new Set(products.flatMap((p) => Object.keys(p?.attributes ?? {})))].sort();
  const remove = (id: number, name: string) => {
    compare.remove(id);
    toast.success(`${name} removed from compare.`);
  };
  const row = (label: string, cell: (p: Product) => ReactNode) => (
    <tr>
      <th scope="row" className={TH}>{label}</th>
      {results.map((r, i) => (
        <td key={compare.ids[i]} className={TD}>{r.data ? cell(r.data) : r.isError ? "—" : <span className="inline-block h-3 w-16 animate-pulse bg-muted" />}</td>
      ))}
    </tr>
  );

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[12px] text-muted-foreground">{compare.ids.length} of {compare.max} products · kept for this browser session</p>
        <button type="button" onClick={() => { compare.clear(); toast.success("Compare list cleared."); }} className="min-h-10 text-[10.5px] font-medium uppercase tracking-[0.06em] text-muted-foreground transition-colors hover:text-destructive">
          Clear all
        </button>
      </div>
      <div className="overflow-x-auto border border-border bg-card shadow-sm">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={TH}><span className="sr-only">Product</span></th>
              {results.map((r, i) => {
                const id = compare.ids[i];
                const p = r.data;
                return (
                  <th key={id} scope="col" className={`${TD} text-left font-normal`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden border border-border bg-muted">
                        {p?.image ? <ProductImage src={p.image} variants={p.image_variants} alt={p.name} sizes="80px" className="object-contain" /> : p ? <NoImage compact /> : null}
                      </div>
                      <button type="button" onClick={() => remove(id, p?.name ?? "Product")} aria-label={`Remove ${p?.name ?? "product"} from compare`} title="Remove from compare" className="-m-2 grid h-10 w-10 place-items-center text-muted-foreground transition-colors hover:text-destructive">
                        <X size={15} />
                      </button>
                    </div>
                    {p ? (
                      <Link href={`/product/${p.id}`} className="mt-2 block font-medium text-foreground transition-colors hover:text-primary">{p.name}</Link>
                    ) : r.isError ? (
                      <span className="mt-2 block text-muted-foreground">This product is no longer available.</span>
                    ) : (
                      <span className="mt-2 block h-4 w-32 animate-pulse bg-muted" />
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {row("Price", (p) => <span className="font-semibold">{price(p)}</span>)}
            {row("Availability", (p) => <StockDot inStock={p.in_stock} stockQuantity={p.stock_quantity} />)}
            {row("Brand", (p) => p.brand?.name ?? "—")}
            {row("Category", (p) => p.category?.name ?? "—")}
            {row("SKU", (p) => <span className="font-mono text-[11.5px]">{p.sku || "—"}</span>)}
            {row("Type", (p) => (p.type === "grouped" ? `${p.children?.length ?? 0} variants` : "Single product"))}
            {attributeNames.map((name) => row(name, (p) => p.attributes?.[name] ?? "—"))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-muted/30 pb-28 md:pb-20">
      <PageHeader crumbs={[{ label: "Compare" }]} title="Compare products" />
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
        <Suspense>
          <CompareTable />
        </Suspense>
      </div>
    </div>
  );
}
