"use client";

import { useState } from "react";
import { ProductImage } from "@/components/shared/ProductImage";
import { ZoomImage } from "@/components/product/ZoomImage";
import { ImageLightbox } from "@/components/product/ImageLightbox";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useProduct } from "@/hooks/useProducts";
import { type ImageVariants } from "@/lib/imageVariants";
import { type Product } from "@/hooks/useProducts";
import { useCart } from "@/context/CartContext";
import { Breadcrumb } from "@/components/shared/Breadcrumb";
import { PriceGate } from "@/components/shared/PriceGate";
import { StockDot } from "@/components/shared/StockDot";
import { CartBar } from "@/components/shared/CartBar";
import { ProductActions } from "@/components/product/ProductActions";
import { MoreFromBrand } from "@/components/product/MoreFromBrand";
import { useToast } from "@/components/shared/Toast";
import { addedMessage, confirmCartChange } from "@/lib/cartFeedback";
import { MAX_CART_QUANTITY } from "@/lib/cart";


// ─── Image Gallery ────────────────────────────────────────────────────────────

function ImagePlaceholder() {
  return (
    <div
      className="w-full h-full flex items-center justify-center"
      style={{
        background: "repeating-linear-gradient(135deg, var(--muted) 0 14px, var(--border) 14px 28px)",
      }}
    >
      <span className="text-[10px] font-medium tracking-[0.08em] uppercase text-muted-foreground">
        No image
      </span>
    </div>
  );
}

function ImageGallery({ images, name }: { images: { url: string; is_primary: boolean; variants?: ImageVariants | null }[]; name: string }) {
  const sorted = [...images].sort((a, b) => (b.is_primary ? 1 : 0) - (a.is_primary ? 1 : 0));
  const [active, setActive] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);

  const prev = () => setActive((i) => (i - 1 + sorted.length) % sorted.length);
  const next = () => setActive((i) => (i + 1) % sorted.length);

  if (sorted.length === 0) {
    return (
      <div className="aspect-[4/3] relative overflow-hidden rounded-lg border border-border bg-muted">
        <ImagePlaceholder />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Main image */}
      <div className="group aspect-[4/3] relative overflow-hidden rounded-lg border border-border bg-muted shadow-sm">
        <ZoomImage
          key={sorted[active].url}
          src={sorted[active].url}
          variants={sorted[active].variants}
          alt={name}
          sizes="(max-width: 767px) 100vw, 50vw"
          onOpen={() => setViewerOpen(true)}
        />
        {sorted.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={prev}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 lg:w-7 lg:h-7 rounded-md border border-border bg-card/90 text-foreground shadow-sm flex items-center justify-center lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={next}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 lg:w-7 lg:h-7 rounded-md border border-border bg-card/90 text-foreground shadow-sm flex items-center justify-center lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight size={14} />
            </button>
          </>
        )}
      </div>

      {viewerOpen && <ImageLightbox images={sorted} index={active} alt={name} onIndex={setActive} onClose={() => setViewerOpen(false)} />}

      {/* Thumbnails */}
      {sorted.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {sorted.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`shrink-0 w-16 h-16 relative overflow-hidden rounded-md border-2 bg-card transition-colors ${
                i === active ? "border-primary" : "border-border hover:border-primary/50"
              }`}
            >
              <ProductImage src={img.url} variants={img.variants} alt={`${name} ${i + 1}`} sizes="64px" className="object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Price Block ─────────────────────────────────────────────────────────────

function PriceBlock({ product }: { product: Product }) {
  return (
    <PriceGate pricesVisible={product.prices_visible}>
      {product.on_sale && product.sale_price !== null ? (
        <div className="flex items-baseline gap-2">
          <span className="text-[24px] font-semibold text-destructive">
            ${product.sale_price.toFixed(2)}
          </span>
          {product.regular_price !== null && (
            <span className="text-[16px] text-muted-foreground line-through">
              ${product.regular_price.toFixed(2)}
            </span>
          )}
          {product.regular_price !== null && product.sale_price !== null && (
            <span className="rounded-sm bg-destructive px-1.5 py-0.5 text-[11px] font-medium text-destructive-foreground">
              -{Math.round((1 - product.sale_price / product.regular_price) * 100)}%
            </span>
          )}
        </div>
      ) : product.current_price !== null ? (
        <span className="text-[24px] font-semibold text-foreground">
          ${product.current_price.toFixed(2)}
        </span>
      ) : (
        <span className="text-[13px] text-muted-foreground">Price not set</span>
      )}
    </PriceGate>
  );
}

// ─── Qty Stepper ─────────────────────────────────────────────────────────────

function QtyStepper({
  value,
  onChange,
  disabled,
  min = 0,
  max,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  min?: number;
  max?: number;
}) {
  return (
    <div className="inline-flex shrink-0 items-center overflow-hidden rounded-md border border-input bg-background shadow-xs">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
        className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-[16px] text-foreground hover:bg-muted transition-colors disabled:opacity-30"
      >
        −
      </button>
      <span className="w-10 text-center text-[13px] text-foreground border-x border-border h-9 sm:h-8 flex items-center justify-center">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={disabled || (max !== undefined && value >= max)}
        aria-label="Increase quantity"
        className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center text-[16px] text-foreground hover:bg-muted transition-colors disabled:opacity-30"
      >
        +
      </button>
    </div>
  );
}

// ─── Simple Product Panel ────────────────────────────────────────────────────

/** The price a buyer pays per unit, as a number (never parsed from formatted text); null when not visible. */
function unitPrice(product: Product): number | null {
  if (!product.prices_visible) return null;
  const price = product.on_sale && product.sale_price !== null ? product.sale_price : product.current_price;
  return price !== null && Number.isFinite(price) && price > 0 ? price : null;
}

const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);

function SimpleAddToCart({ product }: { product: Product }) {
  // Starts at 1 so "Add to cart" works on the first click (it used to start at 0 and do nothing).
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const { addItem } = useCart();
  const toast = useToast();

  const price = unitPrice(product);
  const max = product.stock_quantity !== null && product.stock_quantity > 0 ? Math.min(product.stock_quantity, MAX_CART_QUANTITY) : MAX_CART_QUANTITY;

  const handleAdd = async () => {
    if (qty < 1 || adding) return;
    setAdding(true);
    const result = await addItem(
      {
        product_id: product.id,
        name: product.name,
        sku: product.sku,
        image: product.image,
        price: price ?? product.current_price ?? product.sale_price ?? 0,
        parent_id: product.parent_id,
        parent_name: null,
      },
      qty
    );
    setAdding(false);
    confirmCartChange(toast, result, `${qty} × ${product.name} added to your cart.`);
    if (result.ok) setQty(1);
  };

  return (
    <div className="mt-4">
      <div className="flex items-center gap-3">
        <QtyStepper value={qty} onChange={(n) => setQty(Math.min(max, Math.max(1, n)))} min={1} max={max} disabled={!product.in_stock} />
        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={qty < 1 || !product.in_stock || adding}
          aria-busy={adding || undefined}
          title={product.in_stock ? "Add to Cart" : "This product is out of stock"}
          className="flex-1 rounded-md bg-primary px-6 py-2 text-[11px] font-medium tracking-[0.08em] uppercase text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {!product.in_stock ? "Out of stock" : adding ? "Adding…" : "Add to cart"}
        </button>
      </div>
      {/* Subtotal for the chosen quantity; only when this buyer can see prices. */}
      {price !== null && product.in_stock && (
        <p className="mt-2 flex items-baseline justify-between text-[12.5px] text-muted-foreground" aria-live="polite">
          <span>Subtotal · {qty} × {money(price)}</span>
          <span className="text-[15px] font-semibold text-foreground">{money(price * qty)}</span>
        </p>
      )}
    </div>
  );
}

// ─── Grouped Variant Table ───────────────────────────────────────────────────

function GroupedVariantTable({ product }: { product: Product }) {
  const children = product.children ?? [];
  const [qtys, setQtys] = useState<Record<number, number>>({});
  const [adding, setAdding] = useState(false);
  const { addItem } = useCart();
  const toast = useToast();

  const setQty = (id: number, qty: number) =>
    setQtys((prev) => ({ ...prev, [id]: qty }));

  const selectedCount = Object.values(qtys).filter((q) => q > 0).length;

  const handleAddAll = async () => {
    const chosen = children.filter((child) => (qtys[child.id] ?? 0) > 0);
    if (chosen.length === 0 || adding) return;
    setAdding(true);
    const results = await Promise.all(
      chosen.map((child) =>
        addItem(
          {
            product_id: child.id,
            name: child.name,
            sku: child.sku,
            image: child.image ?? product.image,
            price: child.current_price ?? child.sale_price ?? 0,
            parent_id: product.id,
            parent_name: product.name,
          },
          qtys[child.id]
        )
      )
    );
    setAdding(false);
    const failed = results.find((result) => !result.ok);
    const added = chosen.filter((_, index) => results[index].ok).map((child) => child.name);
    if (added.length > 0) confirmCartChange(toast, { ok: true, notices: results.flatMap((result) => result.notices ?? []) }, addedMessage(added));
    if (failed) confirmCartChange(toast, failed, "");
    setQtys({});
  };

  const variantImage = (child: Product) => ((child.image ?? product.image) ? (
    <div className="w-10 h-10 sm:w-8 sm:h-8 relative shrink-0 overflow-hidden rounded-md border border-border bg-muted">
      <ProductImage
        src={(child.image ?? product.image)!}
        variants={child.image ? child.image_variants : product.image_variants}
        alt={child.name}
        sizes="40px"
        className="object-contain"
      />
    </div>
  ) : null);

  const variantPrice = (child: Product) => {
    const price = child.current_price ?? child.sale_price ?? 0;
    return (
      <PriceGate pricesVisible={child.prices_visible}>
        {child.on_sale && child.sale_price !== null ? (
          <span className="text-destructive font-semibold">${child.sale_price.toFixed(2)}</span>
        ) : price > 0 ? (
          <span>${price.toFixed(2)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </PriceGate>
    );
  };

  const TD = "px-3 py-2 border-b border-border text-left align-middle";
  const TH = "px-3 py-2 text-[10px] font-medium tracking-[0.08em] uppercase text-muted-foreground border-b border-border bg-muted/60 text-left";

  if (children.length === 0) {
    return (
      <p className="text-[12px] text-muted-foreground mt-4">No variants available.</p>
    );
  }

  return (
    <div className="mt-6 pb-24">
      <div className="text-[10px] font-medium tracking-[0.08em] uppercase text-muted-foreground pb-2 mb-0">
        Variants · {children.length} SKUs
      </div>
      {/* Phones: one card per variant, nothing scrolls sideways. */}
      <ul className="overflow-hidden rounded-lg border border-border bg-card shadow-sm sm:hidden">
        {children.map((child) => {
          const qty = qtys[child.id] ?? 0;
          const price = child.current_price ?? child.sale_price ?? 0;
          return (
            <li key={child.id} className="flex items-center gap-3 border-b border-border p-3 last:border-b-0">
              {variantImage(child)}
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium leading-snug text-foreground">{child.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px]">
                  <span className="font-semibold text-foreground">{variantPrice(child)}</span>
                  <StockDot inStock={child.in_stock} stockQuantity={child.stock_quantity} />
                </div>
                {qty > 0 && price > 0 && <p className="mt-0.5 text-[11px] text-muted-foreground">Line total ${(qty * price).toFixed(2)}</p>}
              </div>
              <div className="shrink-0">
                <QtyStepper value={qty} onChange={(n) => setQty(child.id, n)} disabled={!child.in_stock} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-sm sm:block">
        <table className="w-full text-[12px]">
          <thead>
            <tr>
              <th className={TH}>Variant</th>
              <th className={`${TH} hidden sm:table-cell`}>SKU</th>
              <th className={`${TH} text-right`}>Price</th>
              <th className={`${TH} text-right`}>Stock</th>
              <th className={`${TH} text-right`}>Qty</th>
              <th className={`${TH} hidden sm:table-cell text-right`}>Line</th>
            </tr>
          </thead>
          <tbody>
            {children.map((child) => {
              const qty = qtys[child.id] ?? 0;
              const price = child.current_price ?? child.sale_price ?? 0;
              return (
                <tr key={child.id} className="hover:bg-muted/40 transition-colors">
                  <td className={TD}>
                    <div className="flex items-center gap-2">
                      {variantImage(child)}
                      <span className="text-foreground">{child.name}</span>
                    </div>
                  </td>
                  <td className={`${TD} hidden sm:table-cell text-muted-foreground`}>{child.sku}</td>
                  <td className={`${TD} text-right`}>
                    {variantPrice(child)}
                  </td>
                  <td className={`${TD} text-right`}>
                    <StockDot inStock={child.in_stock} stockQuantity={child.stock_quantity} />
                  </td>
                  <td className={`${TD} text-right`}>
                    <QtyStepper value={qty} onChange={(n) => setQty(child.id, n)} disabled={!child.in_stock} />
                  </td>
                  <td className={`${TD} hidden sm:table-cell text-right text-foreground`}>
                    {qty > 0 && price > 0 ? `$${(qty * price).toFixed(2)}` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[11px] text-muted-foreground">
          {selectedCount} variant{selectedCount !== 1 ? "s" : ""} selected
        </span>
        <button
          type="button"
          onClick={() => void handleAddAll()}
          disabled={selectedCount === 0 || adding}
          aria-busy={adding || undefined}
          title={selectedCount === 0 ? "Choose a quantity for at least one variant" : "Add the selected variants to your cart"}
          className="rounded-md bg-primary px-6 py-2 text-[11px] font-medium tracking-[0.08em] uppercase text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Add to cart ({selectedCount})
        </button>
      </div>

      <CartBar />
    </div>
  );
}

// ─── Spec Strip ──────────────────────────────────────────────────────────────

function SpecStrip({ attributes }: { attributes?: Record<string, string> }) {
  if (!attributes || Object.keys(attributes).length === 0) return null;

  const entries = Object.entries(attributes);

  return (
    <div className="border-t border-border bg-card mt-10">
      <div className="px-4 md:px-6 lg:px-8 py-4 border-b border-border">
        <span className="text-[10px] font-medium tracking-[0.1em] uppercase text-muted-foreground">
          Product specifications
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 sm:divide-x divide-border">
        {entries.map(([key, value]) => (
          <div key={key} className="px-4 md:px-6 lg:px-8 py-5 border-b border-border">
            <div className="text-[10px] font-medium tracking-[0.06em] uppercase text-muted-foreground mb-1">
              {key}
            </div>
            <div className="text-[13px] text-foreground">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main Product Detail ──────────────────────────────────────────────────────

/** The product page body. `initialProduct` is the server-rendered guest copy, so the HTML holds the product. */
export function ProductDetail({ id, initialProduct }: { id: string; initialProduct?: Product | null }) {
  const { data: product, isLoading, isError } = useProduct(id, initialProduct);

  if (isLoading) {
    return (
      <div className="min-h-screen animate-pulse bg-muted/30 pb-28 md:pb-20">
        <div className="border-b border-border bg-card px-4 py-3.5 md:px-6 lg:px-8"><div className="h-6 w-2/3 rounded-sm bg-muted" /></div>
        <div className="grid grid-cols-1 gap-0 border-b border-border bg-card md:grid-cols-2">
          <div className="border-b border-border bg-card p-4 md:border-b-0 md:border-r md:p-6 lg:p-8"><div className="aspect-[4/3] rounded-lg bg-muted" /></div>
          <div className="space-y-4 bg-card p-5 md:p-6 lg:p-8">
            <div className="h-4 bg-muted rounded-sm w-1/3" />
            <div className="h-8 bg-muted rounded-sm w-3/4" />
            <div className="h-4 bg-muted rounded-sm w-1/4" />
            <div className="h-6 bg-muted rounded-sm w-1/3" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="flex flex-col items-center justify-center h-60 gap-4">
        <p className="text-[12px] text-muted-foreground">Product not found.</p>
        <Link href="/shop" className="text-[11px] font-medium text-primary hover:text-primary/80">
          ← Back to shop
        </Link>
      </div>
    );
  }

  const images = product.images ?? (product.image ? [{ url: product.image, is_primary: true, variants: product.image_variants }] : []);
  const description = product.short_description || product.description;

  const crumbs = [
    { label: "Shop", href: "/shop" },
    ...(product.category ? [{ label: product.category.name, href: `/category/${product.category.id}` }] : []),
    ...(product.brand ? [{ label: product.brand.name, href: `/brand/${product.brand.id}` }] : []),
    { label: product.name },
  ];

  return (
    <div className="min-h-screen bg-muted/30 pb-28 md:pb-20">
      {/* Breadcrumb */}
      <div className="px-4 md:px-6 lg:px-8 py-3.5 border-b border-border bg-card">
        <Breadcrumb items={crumbs} singleLine />
      </div>

      {/* Hero */}
      <div className="grid grid-cols-1 gap-0 border-b border-border bg-card shadow-sm md:grid-cols-2">
        {/* Left: images */}
        <div className="min-w-0 p-4 md:p-6 lg:p-8 md:border-r border-b md:border-b-0 border-border bg-card">
          <ImageGallery images={images} name={product.name} />
        </div>

        {/* Right: summary */}
        <div className="min-w-0 p-5 md:p-6 lg:p-8 bg-card">
          {/* Brand */}
          {product.brand && (
            <Link
              href={`/brand/${product.brand.id}`}
              className="inline-flex min-h-6 items-center text-[10.5px] font-medium tracking-[0.1em] uppercase text-primary hover:text-primary/80 transition-colors"
            >
              {product.brand.name}
            </Link>
          )}

          {/* Name */}
          <h1 className="text-[26px] md:text-[30px] lg:text-[38px] leading-[1.1] font-semibold tracking-tight mt-1 text-foreground">
            {product.name}
          </h1>

          {/* Category, SKU and barcodes. The category is shown here too because the breadcrumb is cut short on phones. */}
          {(product.category || product.sku || (product.barcodes?.length ?? 0) > 0) && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
              {product.category && (
                <span data-product-category>
                  Category ·{" "}
                  <Link href={`/category/${product.category.id}`} className="text-foreground underline-offset-2 hover:text-primary hover:underline">
                    {product.category.name}
                  </Link>
                  {product.sub_category && (
                    <>
                      {" › "}
                      <Link href={`/category/${product.category.id}?sub_cat=${product.sub_category.id}`} className="text-foreground underline-offset-2 hover:text-primary hover:underline">
                        {product.sub_category.name}
                      </Link>
                    </>
                  )}
                </span>
              )}
              {product.sku && <span>SKU · {product.sku}</span>}
              {(product.barcodes?.length ?? 0) > 0 && <span>Barcode · {product.barcodes!.join(", ")}</span>}
            </div>
          )}

          {/* Sale badge */}
          {product.on_sale && (
            <span className="inline-block mt-3 rounded-sm bg-destructive px-1.5 py-0.5 text-[9px] font-medium tracking-[0.06em] text-destructive-foreground">
              SALE
            </span>
          )}

          {/* Price */}
          <div className="mt-3">
            <PriceBlock product={product} />
          </div>

          {/* Stock */}
          <div className="mt-3">
            <StockDot inStock={product.in_stock} stockQuantity={product.stock_quantity} />
          </div>

          {/* Description */}
          {description && (
            <p className="mt-4 text-[13px] text-muted-foreground leading-relaxed border-t border-border pt-4">
              {description.length > 400 ? description.slice(0, 400) + "…" : description}
            </p>
          )}

          {/* Simple product: qty + add to cart */}
          {product.type === "simple" && <SimpleAddToCart product={product} />}

          {/* Wishlist and Compare */}
          <ProductActions product={product} />
        </div>
      </div>

      {/* Grouped variant table */}
      {product.type === "grouped" && (
        <div className="px-4 md:px-6 lg:px-8 py-6 overflow-x-auto">
          <GroupedVariantTable product={product} />
        </div>
      )}

      {/* Spec strip */}
      <SpecStrip attributes={product.attributes} />

      {/* Other products of the same brand */}
      <MoreFromBrand product={product} />

      {/* CartBar for simple products */}
      {product.type === "simple" && <CartBar />}
    </div>
  );
}
