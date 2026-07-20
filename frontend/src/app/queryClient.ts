import { QueryClient } from "@tanstack/react-query";

import type { CurrentUser } from "../features/auth/api";

export const CURRENT_USER_QUERY_KEY = ["current-user"] as const;

/** Owns all authenticated server state for the active browser session. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

/** Removes every account-scoped query before a different identity is cached. */
export function replaceAuthenticatedUser(
  client: QueryClient,
  user: CurrentUser,
): void {
  client.clear();
  client.setQueryData(CURRENT_USER_QUERY_KEY, user);
  void client.invalidateQueries({
    queryKey: CURRENT_USER_QUERY_KEY,
    refetchType: "none",
  });
}

/** Clears local server state when the active session becomes invalid. */
export function clearAuthenticatedCache(client: QueryClient): void {
  client.clear();
}
