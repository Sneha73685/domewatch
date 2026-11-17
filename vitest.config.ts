import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Test configuration is kept separate from vite.config.ts: Vitest 4 runs on its
// own (newer) Vite, so the app's Vite 5 plugins (React SWC, lovable-tagger) are
// not loaded here. JSX is compiled using "jsx": "react-jsx" from tsconfig.app.json.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    // Node 25+ defines an experimental global localStorage (undefined unless
    // --localstorage-file is set) that shadows jsdom's. Disable it in workers.
    execArgv: ["--no-experimental-webstorage"],
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/test/**",
        "src/main.tsx",
        "src/vite-env.d.ts",
        // Generated shadcn/ui primitives (vendored; exercised indirectly).
        "src/components/ui/**",
      ],
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "coverage",
    },
  },
});
