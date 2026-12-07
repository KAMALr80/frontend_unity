"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GitCompare, Heart } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/shared/Toast";
import { useToggleWishlist, useWishlist } from "@/hooks/useWishlist";
import { useCompare } from "@/hooks/useCompare";
import { apiErrorMessage } from "@/lib/apiError";
import { clearIntent, loginUrlFor, readIntent, type AuthIntent } from "@/lib/authIntent";
import type { Product } from "@/hooks/useProducts";

const ACTION =
  "flex min-h-10 lg:min-h-0 items-center gap-1.5 text-[10.5px] font-medium tracking-[0.06em] uppercase transition-colors disabled:opacity-50";

/**
 * Wishlist and Compare on the product page (client report #8).
 * Guests are told to sign in and sent to login; after login they come back here and the action is completed.
 * Every outcome is confirmed with a toast, a wishlist change only once the server has accepted it.
 */
export function ProductActions({ product }: { product: Product }) {
  const router = useRouter();
  const toast = useToast();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: wishlist, isSuccess: wishlistLoaded } = useWishlist();
  const toggleWishlistItem = useToggleWishlist();
  const compare = useCompare();

  const wishlisted = (wishlist ?? []).some((item) => item.product_id === product.id);
  const compared = compare.has(product.id);

  const signInFor = (intent: AuthIntent) => {
    toast.info(intent === "wishlist" ? "Sign in to save products to your wishlist." : "Sign in to compare products.");
    router.push(loginUrlFor(window.location.pathname + window.location.search, intent));
  };

  const changeWishlist = async (onlyAdd: boolean) => {
    if (onlyAdd && wishlisted) return toast.info(`${product.name} is already in your wishlist.`);
    try {
      const result = await toggleWishlistItem(product.id, { name: product.name, sku: product.sku, image: product.image, in_stock: product.in_stock });
      if (result === "added") toast.success(`${product.name} added to your wishlist.`);
      if (result === "removed") toast.success(`${product.name} removed from your wishlist.`);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Your wishlist could not be updated. Please try again."));
    }
  };

  const changeCompare = (onlyAdd: boolean) => {
    if (onlyAdd && compared) return toast.info(`${product.name} is already in your compare list.`);
    const result = compare.toggle(product.id);
    if (result === "added") toast.success(`${product.name} added to compare (${compare.ids.length + 1} of ${compare.max}).`);
    if (result === "removed") toast.success(`${product.name} removed from compare.`);
    if (result === "full") toast.error(`You can compare up to ${compare.max} products. Remove one to add another.`);
  };

  // Back from login with ?intent=…: finish the action once (the wishlist must be loaded to know whether the
  // product is already in it), then drop the parameter so a refresh doesn't repeat it.
  const handled = useRef(false);
  const finishIntent = useEffectEvent(() => {
    if (handled.current || authLoading || !isAuthenticated) return;
    const intent = readIntent(window.location.search);
    if (intent === "wishlist" && !wishlistLoaded) return;
    handled.current = true;
    if (!intent) return;
    clearIntent();
    if (intent === "wishlist") void changeWishlist(true);
    else changeCompare(true);
  });
  useEffect(() => finishIntent(), [authLoading, isAuthenticated, wishlistLoaded]);

  return (
    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 border-t border-border">
      <button
        type="button"
        onClick={() => (isAuthenticated ? void changeWishlist(false) : signInFor("wishlist"))}
        aria-pressed={isAuthenticated ? wishlisted : undefined}
        title={isAuthenticated ? (wishlisted ? "Remove from wishlist" : "Add to wishlist") : "Sign in to add to your wishlist"}
        className={`${ACTION} ${wishlisted ? "text-destructive" : "text-muted-foreground hover:text-foreground"}`}
      >
        <Heart size={13} fill={wishlisted ? "currentColor" : "none"} />
        {wishlisted ? "Wishlisted" : "Wishlist"}
      </button>
      <button
        type="button"
        onClick={() => (isAuthenticated ? changeCompare(false) : signInFor("compare"))}
        aria-pressed={isAuthenticated ? compared : undefined}
        title={isAuthenticated ? (compared ? "Remove from compare" : "Add to compare") : "Sign in to compare products"}
        className={`${ACTION} ${compared ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
      >
        <GitCompare size={13} />
        {compared ? "In compare" : "Compare"}
      </button>
      {isAuthenticated && compare.ids.length > 0 && (
        <Link href="/compare" className={`${ACTION} text-primary hover:text-primary/80 no-underline`}>
          View compare ({compare.ids.length})
        </Link>
      )}
    </div>
  );
}
