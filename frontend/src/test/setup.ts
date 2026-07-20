import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Keep DOM state deterministic across feature tests.
afterEach(() => cleanup());
