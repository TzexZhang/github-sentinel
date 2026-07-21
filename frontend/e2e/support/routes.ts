const directVite = /:5173(?:\/|$)/.test(process.env.PLAYWRIGHT_BASE_URL ?? "");

/** Keeps production gateway URLs exact while supporting Vite's canonical trailing slash. */
export function dashboardPath(hashRoute: `/${string}`): string {
  return `${directVite ? "/dashboard/#" : "/dashboard#"}${hashRoute}`;
}
