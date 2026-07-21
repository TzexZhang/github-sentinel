/// <reference types="vitest/config" />

import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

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
