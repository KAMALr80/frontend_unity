/**
 * A message for a failed API call, for toasts and forms. Business refusals (422 with a message) are shown as the
 * server wrote them; rate limits, lost connections and other failures get a neutral message.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const e = error as { response?: { status?: number; data?: { message?: string } }; request?: unknown } | null;
  const response = e?.response;
  if (!response) return e?.request ? "We couldn't reach the server. Check your connection and try again." : fallback;
  if (response.status === 422 && response.data?.message) return response.data.message;
  if (response.status === 429) return "Too many requests at once. Please wait a moment and try again.";
  if (response.status === 401) return "Your session has ended. Please sign in again.";
  return fallback;
}
