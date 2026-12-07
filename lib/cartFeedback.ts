import type { CartChangeResult } from "@/context/CartContext";

interface ToastLike {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

/**
 * Turns the outcome of a cart change into user feedback: the success message, plus any server notice that came
 * with it (e.g. "quantity limited to 4"), or the server's reason when it failed.
 */
export function confirmCartChange(toast: ToastLike, result: CartChangeResult, successMessage: string) {
  if (!result.ok) {
    toast.error(result.message ?? "Your cart could not be updated. Please try again.");
    return;
  }
  toast.success(successMessage);
  result.notices?.forEach((notice) => toast.info(notice));
}

/** "3 products added to your cart." / "Product name added to your cart." */
export function addedMessage(names: string[]): string {
  if (names.length === 1) return `${names[0]} added to your cart.`;
  return `${names.length} products added to your cart.`;
}
