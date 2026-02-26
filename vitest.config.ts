import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    setupFiles: ["./src/setup.ts"],
    fileParallelism: false,
    sequence: {
      concurrent: false,
    },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    include: [
      "tests/upload.test.ts",
      "tests/status.test.ts",
      "tests/download-url.test.ts",
      "tests/lifecycle.test.ts",
      "tests/idempotency.test.ts",
      "tests/rate-limits.test.ts",
    ],
  },
});
