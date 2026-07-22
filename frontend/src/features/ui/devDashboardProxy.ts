const UI_COOKIE_NAME = "github_sentinel_ui_version";

/** Reads the UI choice without treating similarly named cookies as a match. */
export function requestsGradio(cookieHeader: string | undefined): boolean {
  return (cookieHeader ?? "")
    .split(";")
    .map((part) => part.trim())
    .some((part) => part === `${UI_COOKIE_NAME}=gradio`);
}

/** Returns a Vite bypass path for React, or undefined to proxy Gradio. */
export function dashboardBypassPath(
  cookieHeader: string | undefined,
  requestUrl: string | undefined,
): string | undefined {
  if (requestsGradio(cookieHeader)) return undefined;
  // Vite's configured base requires the trailing slash on the exact dashboard entry.
  return requestUrl === "/dashboard" ? "/dashboard/" : requestUrl;
}

/** Keeps backend mount redirects on the public dashboard route. */
export function rewriteGradioLocation(location: string | undefined): string | undefined {
  return location?.replace(/\/_ui\/gradio/, "/dashboard");
}

/** Maps public dashboard paths to the internal mount without triggering its slash redirect. */
export function rewriteGradioPath(path: string): string {
  const rewritten = path.replace(/^\/dashboard/, "/_ui/gradio");
  return rewritten.replace(/^\/_ui\/gradio(?=\?|$)/, "/_ui/gradio/");
}

/** Routes Gradio's root-relative runtime files while preserving public auth pages. */
export function rewriteBackendFallback(
  cookieHeader: string | undefined,
  requestUrl: string | undefined,
): string {
  const path = requestUrl ?? "/";
  if (!requestsGradio(cookieHeader) || /^\/(?:login|register)(?:[/?]|$)/.test(path)) {
    return path;
  }
  return path.startsWith("/_ui/gradio") ? path : `/_ui/gradio${path}`;
}
