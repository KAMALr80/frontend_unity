/**
 * The product compare list (client report #8). Client-side only, as agreed in the audit: it lives in this
 * browser tab's sessionStorage, per signed-in account, and is gone when the tab closes. No server API.
 */

export const COMPARE_MAX = 4;

export type CompareResult = "added" | "removed" | "full";

/** Adds or removes `id`. A full list is left unchanged; a product is never listed twice. */
export function toggleInList(list: readonly number[], id: number, max = COMPARE_MAX): { list: number[]; result: CompareResult } {
  if (list.includes(id)) return { list: list.filter((x) => x !== id), result: "removed" };
  if (list.length >= max) return { list: [...list], result: "full" };
  return { list: [...list, id], result: "added" };
}

/** Reads a stored list, dropping anything that is not a positive integer id, duplicates and overflow. */
export function parseList(raw: string | null, max = COMPARE_MAX): number[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const ids = parsed.filter((x): x is number => Number.isInteger(x) && x > 0);
    return [...new Set(ids)].slice(0, max);
  } catch {
    return [];
  }
}

const storageKey = (userId: number) => `unity_compare_${userId}`;
const EMPTY: number[] = [];
const listeners = new Set<() => void>();
/** Cache per key so useSyncExternalStore gets the same array until the list really changes. */
const cache = new Map<string, number[]>();

export function readCompare(userId: number | null | undefined): number[] {
  if (!userId || typeof window === "undefined") return EMPTY;
  const key = storageKey(userId);
  if (!cache.has(key)) {
    let raw: string | null = null;
    try { raw = window.sessionStorage.getItem(key); } catch { /* storage blocked: start empty */ }
    cache.set(key, parseList(raw));
  }
  return cache.get(key)!;
}

export function writeCompare(userId: number, list: number[]): void {
  const key = storageKey(userId);
  cache.set(key, list);
  try { window.sessionStorage.setItem(key, JSON.stringify(list)); } catch { /* kept in memory for this page */ }
  listeners.forEach((notify) => notify());
}

export function subscribeCompare(notify: () => void): () => void {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}

export const EMPTY_COMPARE = EMPTY;
