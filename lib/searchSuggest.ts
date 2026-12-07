/**
 * Header search suggestions (client report #7). The API (GET /api/products/suggest?q=) matches name, SKU and
 * barcode and returns at most 8 products without prices.
 */

/** Shortest text that asks for suggestions (the API answers shorter text with an empty list). */
export const MIN_SUGGEST_LENGTH = 2;
/** Pause in typing before asking, so one word is one request rather than one per key. */
export const SUGGEST_DEBOUNCE_MS = 150;
/** The API's limit on the text. */
export const MAX_SUGGEST_LENGTH = 100;

export interface Suggestion {
  id: number;
  name: string;
  sku: string | null;
  brand: string | null;
  image: string | null;
  image_variants?: Partial<Record<"64" | "256" | "512" | "1024" | "original", string>> | null;
}

/** The text as it is sent: spaces collapsed, trimmed, cut to the API's limit; null when too short to ask. */
export function suggestTerm(input: string): string | null {
  const term = input.replace(/\s+/g, " ").trim().slice(0, MAX_SUGGEST_LENGTH);
  return term.length >= MIN_SUGGEST_LENGTH ? term : null;
}

/**
 * What can be shown for `typed` while its own answer is on the way: the earlier suggestions that still match it
 * (every word of the text in the name, SKU or brand). Typing on ("ra" → "raw") narrows the list at once; a different
 * search keeps nothing, so suggestions for older text are never shown for newer text.
 */
export function narrowSuggestions(items: Suggestion[], typed: string): Suggestion[] {
  const words = typed.toLowerCase().split(" ").filter(Boolean);
  if (words.length === 0) return [];
  return items.filter((item) => {
    const text = `${item.name} ${item.sku ?? ""} ${item.brand ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The list page for a search, as the search form has always used. */
export function searchHref(term: string): string {
  return `/shop?search=${encodeURIComponent(term.trim())}`;
}

/**
 * The option highlighted after an arrow key, wrapping at both ends; -1 means none (focus stays in the box).
 * `count` is the number of options (suggestions plus "See all results").
 */
export function moveActive(current: number, count: number, key: "ArrowDown" | "ArrowUp"): number {
  if (count <= 0) return -1;
  if (key === "ArrowDown") return current >= count - 1 ? 0 : current + 1;
  return current <= 0 ? count - 1 : current - 1;
}
