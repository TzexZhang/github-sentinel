/** Builds public History API routes shared by Vite and the production gateway. */
export function dashboardPath(route: `/${string}`): string {
  return `/dashboard${route}`;
}
