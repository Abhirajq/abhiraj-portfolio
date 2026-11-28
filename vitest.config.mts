import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Run through `npm test` (scripts/vitest.mjs), which works around a Windows drive-letter casing issue.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
