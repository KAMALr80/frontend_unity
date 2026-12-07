import { QueryClient, isServer } from "@tanstack/react-query";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes — catalogue data changes infrequently
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

/**
 * The QueryClient for this render. On the server every request gets its own: a module-level client was shared
 * by all requests, so a page rendered with a product cached by an earlier request (up to 5 minutes old: stale
 * images/stock in the HTML, then a hydration mismatch in the browser) and requests could see each other's
 * data. In the browser one client lives for the whole visit.
 */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
