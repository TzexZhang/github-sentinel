/// <reference types="vitest/config" />

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Keeps dashboard assets isolated from the existing server-rendered UI. */
export default defineConfig({
  base: "/dashboard/",
  plugins: [react()],
  build: {
    assetsDir: "react-assets",
  },
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
