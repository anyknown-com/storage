import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "storage",
    environment: "node",
    include: ["src/**/*.test.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
