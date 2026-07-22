/// <reference types="vitest/config" />

import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import {
  dashboardBypassPath,
  rewriteBackendFallback,
  rewriteGradioLocation,
  rewriteGradioPath,
} from "./src/features/ui/devDashboardProxy";

/** Keeps dashboard assets isolated from the existing server-rendered UI. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    base: "/dashboard/",
    plugins: [react()],
    build: {
      assetsDir: "react-assets",
    },
    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8000",
        "/dashboard": {
          target: env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8000",
          ws: true,
          headers: {
            // Gradio uses this prefix when generating public asset and API URLs.
            "X-Forwarded-Prefix": "/dashboard",
          },
          // Direct Vite development mirrors the gateway's cookie-based UI selection.
          bypass: (request) => dashboardBypassPath(request.headers.cookie, request.url),
          configure: (proxy) => {
            proxy.on("proxyRes", (response) => {
              response.headers.location = rewriteGradioLocation(response.headers.location);
            });
          },
          rewrite: rewriteGradioPath,
        },
        "/": {
          // Gradio serves assets and runtime endpoints from root-level paths.
          target: env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8000",
          ws: true,
          bypass: (request) => {
            request.url = rewriteBackendFallback(request.headers.cookie, request.url);
          },
        },
      },
    },
    test: {
      environment: "jsdom",
      // Playwright owns e2e/*.spec.ts; Vitest only collects colocated React unit tests.
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: "./src/test/setup.ts",
    },
  };
});
