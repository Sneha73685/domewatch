# Bundle Analysis

Investigation of the production JavaScript bundle (Milestone 4) and the optimisation applied in Milestone 5.

## Result

The Analytics page is now lazy-loaded (Milestone 5). Production build output:

| | Before (M4) | After (M5) | Change |
|---|---|---|---|
| Initial JavaScript, minified | 878.8 kB | **499.8 kB** | **−43%** |
| Initial JavaScript, gzip | 251.1 kB | **148.0 kB** | **−41%** |
| `Analytics-*.js` (downloaded when `/analytics` is opened) | — | 381.3 kB (104.2 kB gzip) | — |
| CSS | 34.2 kB | 34.3 kB | — |

The initial bundle is now below Vite's 500 kB warning threshold. Sizes are Vite's reported figures.

**How it works:** `src/App.tsx` imports Analytics with `React.lazy`. `src/components/LazyRoute.tsx` shows the app's spinner while the page downloads and, if the download fails (for example offline, or after a redeploy), a "This page could not be loaded" message with a reload button instead of a blank screen.

**Verification:**

- `src/App.test.tsx` checks that `/analytics` shows the loading state and then the page, and that other routes render immediately; `src/components/LazyRoute.test.tsx` covers the loading and failure states.
- In headless Chrome, the production build's `/analytics` page rendered all 7 bars and 6 line points of its two charts (`docs/screenshots/analytics.png`).
- All other tests are unchanged and pass.

## Method (Milestone 4)

A temporary Vite configuration, layered over the project's own `vite.config.ts`, assigned every npm package and every source file to its own chunk (`build.rollupOptions.output.manualChunks`). The resulting per-chunk sizes give each module's minified and gzip contribution. No analyzer dependency was added, and the temporary configuration was removed afterwards. Per-module splitting adds a little overhead, so the totals (≈907 kB) are slightly higher than the real single-chunk build.

## Composition (Milestone 4, before splitting)

| Group | Minified | Share | Imported by |
|---|---|---|---|
| **Recharts and its charting dependencies** (d3-*, lodash, react-smooth, decimal.js-light, …) | ~372 kB | **41%** | `pages/Analytics.tsx` only |
| React + React DOM + scheduler | ~142 kB | 16% | Everything |
| Radix UI primitives + floating-ui | ~129 kB | 14% | Shared UI components |
| i18next + react-i18next | ~53 kB | 6% | Language support |
| sonner | ~29 kB | 3% | Notifications |
| lucide-react (tree-shaken icons) | ~23 kB | 3% | Icons |
| React Router | ~21 kB | 2% | Routing |
| tailwind-merge | ~20 kB | 2% | `cn()` utility |
| **All application code** (`src/`) | ~114 kB | 13% | — |

Largest application modules: `pages/Settings.tsx` (10 kB), `pages/Detection.tsx` (8 kB), `pages/Analytics.tsx` (7 kB), `pages/Operators.tsx` (6 kB), `pages/Countermeasures.tsx` (6 kB). All 13 pages together are ~62 kB.

## Further options (not applied)

- **Route-level lazy loading for the remaining pages:** pages total ~62 kB, so splitting every route saves little and adds a loading state to each first navigation. Only worthwhile if pages grow.
- **Recharts 3 or a lighter chart library:** could shrink the Analytics chunk, but would be a major upgrade or a rewrite of the page.
- **Replacing `tailwind-merge` or `i18next`:** both are used throughout; the savings do not justify it.

When changing the bundle, re-run `npm run build`, compare chunk sizes, run `npm test`, and load `/analytics` in a browser, including on a slow network profile.
