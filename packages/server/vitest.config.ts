import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.spec.ts"],
    // better-sqlite3 is a native addon, do not transform it
    server: {
      deps: {
        external: ["better-sqlite3"],
      },
    },
  },
});
