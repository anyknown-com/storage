import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  test: {
    name: "storage",
    environment: "node",
    include: mode === "postgres" ? ["tests/postgres/**/*.test.ts"] : ["src/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
}));
