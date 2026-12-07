import { useCallback, useSyncExternalStore } from "react";
import { useAuth } from "@/context/AuthContext";
import { COMPARE_MAX, EMPTY_COMPARE, readCompare, subscribeCompare, toggleInList, writeCompare, type CompareResult } from "@/lib/compare";

/** The signed-in buyer's compare list for this browser session (see lib/compare.ts). Empty for guests. */
export function useCompare() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const ids = useSyncExternalStore(subscribeCompare, () => readCompare(userId), () => EMPTY_COMPARE);

  const toggle = useCallback((productId: number): CompareResult | null => {
    if (!userId) return null;
    const { list, result } = toggleInList(readCompare(userId), productId);
    if (result !== "full") writeCompare(userId, list);
    return result;
  }, [userId]);

  const remove = useCallback((productId: number) => {
    if (userId) writeCompare(userId, readCompare(userId).filter((id) => id !== productId));
  }, [userId]);

  const clear = useCallback(() => {
    if (userId) writeCompare(userId, []);
  }, [userId]);

  return { ids, max: COMPARE_MAX, has: (id: number) => ids.includes(id), toggle, remove, clear };
}
