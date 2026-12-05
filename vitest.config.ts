import { defineConfig } from "vitest/config"
import path from "node:path"

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // The tests never reach the real database: db and auth are replaced in each file
    env: { NEXTAUTH_SECRET: "test-secret-for-unit-tests-only-0123456789" },
  },
})
