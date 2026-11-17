# Dependency and Security Audit

Results of the Milestone 2 dependency and `npm audit` review (November 2026). Tooling: Node.js 26, npm 11. The repository uses **npm only**; `package-lock.json` is the single lockfile.

## 1. Summary

| Metric | Before M2 | After M2 | After M3 | After M4 | After M5 |
|---|---|---|---|---|---|
| Direct dependencies (runtime + dev) | 69 | 65 | 40 (24 runtime, 16 dev) | 48 (24 runtime, 24 dev) | 48 (24 runtime, 24 dev) |
| `npm audit` findings | 28 (2 low, 8 moderate, 18 high) | 15 (14 moderate, 1 high) | 15 (unchanged) | 15 (unchanged) | **4** (3 moderate, 1 high) |
| Distinct open advisories | n/a | 13, from 3 root causes: Vite 5, React Router 6, typescript-eslint's `minimatch`/`glob` | 13 | 13 | 11, from 2 root causes: Vite 5, React Router 6 |
| Open advisories reachable in the production bundle | n/a | 0 (see §4.2) | 0 | 0 | 0 |

No `package.json` version range was widened to a new major, and `npm audit fix --force` was not used.

## 2. Dependency usage

Each dependency was checked for: direct imports in application code, imports from shadcn/ui components (and whether that component is itself used), references from configuration files (Vite, Tailwind, PostCSS, ESLint), and whether another installed package requires it as a peer dependency.

### 2.1 Removed

| Package | Type | Evidence it was unused |
|---|---|---|
| `mongodb` | runtime | Node.js database driver; cannot run in a browser. Its only import (`src/lib/mongodb.ts`) was for unused type names and was removed in M1. Also the sole source of the `socks`/`ip-address` audit findings |
| `zod` | runtime | No imports anywhere; not a required peer of any installed package. Had a high-severity audit finding |
| `@hookform/resolvers` | runtime | No imports anywhere (`ui/form.tsx` uses `react-hook-form`, not the resolvers) |
| `@tailwindcss/typography` | dev | Not listed in `tailwind.config.ts` `plugins`; no `prose` classes in use. Source of the `postcss-selector-parser` finding |

### 2.2 Retained

> Sections 2.2–2.4 record the state after Milestone 2. Milestone 3 removed 25 of the packages listed below as retained; see [§5](#5-milestone-3-changes).

| Package(s) | Reason retained |
|---|---|
| `react`, `react-dom`, `react-router-dom`, `react-i18next`, `i18next`, `lucide-react`, `sonner`, `recharts`, `clsx`, `tailwind-merge`, `class-variance-authority` | Imported by application code |
| Radix packages for `avatar`, `dialog` (via `sheet`), `dropdown-menu`, `label`, `progress`, `scroll-area`, `separator`, `slider`, `slot`, `switch`, `tabs`, `toast`, `tooltip` | Used by shadcn/ui components that the app renders |
| `@tanstack/react-query` | `QueryClientProvider` is mounted in `src/App.tsx`. No queries use it; removing it would change application code, so it is deferred |
| `next-themes` | Imported by `ui/sonner.tsx`, which the app renders (although the app never provides a `next-themes` theme; see known issues) |
| `tailwindcss-animate` | Tailwind plugin (`tailwind.config.ts`) |
| `date-fns` | Not imported directly, but a **required peer dependency** of `react-day-picker` |
| `@radix-ui/react-accordion`, `-alert-dialog`, `-aspect-ratio`, `-checkbox`, `-collapsible`, `-context-menu`, `-hover-card`, `-menubar`, `-navigation-menu`, `-popover`, `-radio-group`, `-select`, `-toggle`, `-toggle-group`; `cmdk`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-hook-form`, `react-resizable-panels`, `vaul` | Imported **only** by shadcn/ui component files that the app does not use. Removing them requires deleting those component files first, which is deferred (see [repository-maintenance.md](repository-maintenance.md#proposed-clean-ups-not-yet-applied)). Removing the packages alone would break `tsc` and lint |
| `vite`, `@vitejs/plugin-react-swc`, `typescript`, `@types/*` | Build and type-check toolchain (`@types/node` is used by `vite.config.ts`) |
| `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals` | Referenced by `eslint.config.js` |
| `tailwindcss`, `postcss`, `autoprefixer` | Referenced by `tailwind.config.ts` / `postcss.config.js` |
| `lovable-tagger` | Lovable editor integration (`vite.config.ts`); kept until continued Lovable use is confirmed |

### 2.3 Missing, duplicate and peer-dependency checks

- **Missing:** none. `i18next` was added in M1; `npm ls --all` reports no missing, invalid or extraneous packages.
- **Duplicates:** none declared twice. Two toast libraries (`@radix-ui/react-toast` and `sonner`) are both mounted in `App.tsx`; this is an application-level duplication, not a dependency error.
- **Peers:** all peer ranges satisfied. `typescript-eslint@8.72.2` requires `typescript >=4.8.4 <6.1.0` (installed 5.6.3) and `eslint ^8.57 || ^9 || ^10` (installed 9.39.5).
- **Pre-release dependency:** `eslint-plugin-react-hooks` is pinned to a release candidate (`5.1.0-rc-…`); stable 5.2.0 is within the declared range.

### 2.4 Outdated packages

`npm outdated` lists many packages behind their latest versions. They were deliberately **not** bulk-updated in M2. Notable major versions available:

| Package | Installed | Latest | Notes |
|---|---|---|---|
| `vite` | 5.4.21 | 8.x | Required to close the remaining dev-server advisories (§4.1) |
| `react-router-dom` | 6.30.6 | 7.x | Closes two advisories that are not reachable in this app (§4.2) |
| `react`, `react-dom` | 18.3.1 | 19.x | Not required |
| `tailwindcss` | 3.4.17 | 4.x | Significant configuration migration |
| `eslint` | 9.39.5 | 10.x | Not required |
| `lucide-react`, `recharts`, `sonner`, `tailwind-merge`, `i18next`, `react-i18next`, `date-fns`, `react-day-picker`, `vaul`, `react-resizable-panels`, `next-themes` | various | newer majors | Not required |

Most Radix packages, `@tanstack/react-query`, `autoprefixer`, `react-hook-form`, `typescript` and the `@types/*` packages also have newer *minor* versions available inside their declared ranges.

## 3. Security fixes applied

1. **Removed unused packages** (§2.1). This resolved findings in `zod`, `@tailwindcss/typography`, `socks` and `ip-address`.
2. **`npm audit fix` (without `--force`).** This applies only updates that stay inside the existing `package.json` ranges; it was reviewed with `--dry-run` first. Direct dependencies updated in place: `vite` 5.4.10 → 5.4.21, `react-router-dom` 6.27.0 → 6.30.6, `postcss` 8.4.47 → 8.5.33, `eslint` and `@eslint/js` 9.13.0 → 9.39.5. Plus transitive patches.
3. **`typescript-eslint` 8.11.0 → 8.72.2** (same major). Step 2 raised ESLint to 9.39.5, which crashes typescript-eslint versions before 8.15 (`Error while loading rule '@typescript-eslint/no-unused-expressions'`). Updating within major 8 restored linting with **no change** in lint findings.

**Side effect on CSS output:** the updated `autoprefixer`/`caniuse-lite` data removed two redundant `-webkit-backdrop-filter` fallbacks from Tailwind's `.transition` utility (316 bytes). All other generated CSS is byte-identical. This only affects transitioning `backdrop-filter` in Safari 17 and older.

## 4. Findings

### 4.1 Per-finding record (baseline: 28)

Severity is the highest advisory severity npm reported for that package. "Direct" means listed in `package.json`.

| # | Package | Severity | Direct / transitive | Patched version | Breaking? | Outcome / recommended action |
|---|---|---|---|---|---|---|
| 1 | `@babel/runtime` | moderate | transitive | 7.26.10+ | No | ✅ Fixed: 7.29.14 |
| 2 | `@eslint/plugin-kit` | low | transitive | 0.3.4+ | No | ✅ Fixed: 0.4.1 |
| 3 | `@humanfs/node` | moderate | transitive | 0.16.8+ | No | ✅ Fixed: 0.16.8 |
| 4 | `@remix-run/router` | high | transitive | 1.23.3+ | No | ✅ Fixed: 1.23.4 |
| 5 | `@tailwindcss/typography` | moderate | direct (dev) | via `postcss-selector-parser` | n/a | ✅ Removed (unused) |
| 6 | `ajv` | moderate | transitive | 6.14.0+ | No | ✅ Fixed: 6.15.0 |
| 7 | `brace-expansion` | high | transitive | 1.1.21+ / 2.1.7+ | No | ✅ Fixed: 1.1.22, 2.1.8, 5.0.13 |
| 8 | `browserslist` | high | transitive | 4.28.7+ | No | ✅ Fixed: 4.29.5 |
| 9 | `esbuild` | moderate | transitive (via `vite`) | 0.25.0+ | **Yes**: Vite 5 pins esbuild 0.21 | ⚠️ Open: needs a Vite major upgrade. Dev server only |
| 10 | `eslint` | low | direct (dev) | 9.27+ | No | ✅ Fixed: 9.39.5 |
| 11 | `flatted` | high | transitive | 3.4.2+ | No | ✅ Fixed: 3.4.4 |
| 12 | `glob` | high → moderate | transitive (via `tailwindcss` → `sucrase`) | 14.0.2+ | **Yes** (glob major) | ⚠️ Partially fixed: 10.5.0 closes the high CLI command-injection advisory; the moderate AbortSignal advisory remains. Build-time only; DomeWatch does not invoke the glob CLI |
| 13 | `ip-address` | high | transitive (via `mongodb`) | n/a | n/a | ✅ Removed with `mongodb` |
| 14 | `js-yaml` | high | transitive | 4.3.2+ | No | ✅ Fixed: 4.3.2 |
| 15 | `lodash` | high | transitive | 4.17.24+ | No | ✅ Fixed: 4.18.1 |
| 16 | `minimatch` | high → moderate | transitive (via `typescript-eslint`) | 11.0.1+ | **Yes**: requires a typescript-eslint release that adopts minimatch 11 | ⚠️ Partially fixed: the high ReDoS advisories are closed; the moderate "globparts amplification" advisory remains (still present with typescript-eslint 8.72.2). Lint-time only, on trusted config globs |
| 17 | `nanoid` | high | transitive | 3.3.18+ | No | ✅ Fixed: 3.3.20 |
| 18 | `picomatch` | high | transitive | 2.3.2+ | No | ✅ Fixed: 2.3.2 |
| 19 | `postcss` | high | direct (dev) | 8.5.23+ | No | ✅ Fixed: 8.5.33 |
| 20 | `postcss-selector-parser` | moderate | transitive | 6.1.5+ | No | ✅ Fixed: 6.1.6 |
| 21 | `react-router` | high → moderate | transitive | 7.18.0+ | **Yes** (React Router 7) | ⚠️ Partially fixed: 6.30.6 closes the high XSS/open-redirect advisory. Two moderate advisories remain, **not reachable** here (§4.2) |
| 22 | `react-router-dom` | high → moderate | direct | 7.18.0+ | **Yes** | ⚠️ As #21 |
| 23 | `rollup` | high | transitive | 4.59.0+ | No | ✅ Fixed: 4.68.4 |
| 24 | `socks` | moderate | transitive (via `mongodb`) | n/a | n/a | ✅ Removed with `mongodb` |
| 25 | `source-map-js` | high | transitive | 1.2.2+ | No | ✅ Fixed: 1.2.2 |
| 26 | `vite` | high | direct (dev) | 6.4.4+ | **Yes** (Vite 6+) | ⚠️ Partially fixed: 5.4.21 closes the 5.4.x advisories. Eight dev-server advisories remain (one high, Windows-only `launch-editor`) (§4.2) |
| 27 | `yaml` | moderate | transitive | 2.8.3+ | No | ✅ Fixed: 2.9.1 |
| 28 | `zod` | high | direct | 4.6.6+ | **Yes** (Zod 4) | ✅ Removed (unused) |

### 4.2 Remaining findings (15)

The 15 remaining `npm audit` entries come from **13 distinct advisories**. npm also lists parent packages (`@vitejs/plugin-react-swc`, `lovable-tagger`, the `@typescript-eslint/*` packages, `typescript-eslint`, `sucrase`) because they depend on the vulnerable versions; these are not additional vulnerabilities.

| Root cause | Advisories | Affects production bundle? | Exposure in DomeWatch | Recommended action |
|---|---|---|---|---|
| **Vite 5.4.21** (+ esbuild 0.21) | GHSA-67mh-4wv8-2f99 (esbuild dev server), GHSA-4w7w-66w2-5vf9, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-fx2h-pf6j-xcff, and `launch-editor` GHSA-v6wh-96g9-6wx3, GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm (high, Windows) | No: development server only | Elevated because `vite.config.ts` binds the dev server to all interfaces (`host: "::"`), so these are reachable from the local network while `npm run dev` runs | Dedicated milestone: upgrade to Vite 6.4.4+ (or current) together with `@vitejs/plugin-react-swc` and `lovable-tagger`, after confirming Lovable compatibility. Until then, run the dev server only on trusted networks, or bind it to `localhost` if Lovable is no longer used |
| **React Router 6.30.6** | GHSA-wrjc-x8rr-h8h6 (open redirect via backslash in `<Link>`/`useNavigate`), GHSA-337j-9hxr-rhxg (constructor injection in `deserializeErrors`) | Yes (library is bundled) | **Not reachable**: at the time of this review all 33 `navigate()` calls used hard-coded literal paths and there were no `<Link>` components. Since then, Milestone 3 removed files containing some of those calls and Milestone 4 added two `<Link to="/dashboard">` components (Header, Sidebar); today there are 23 `navigate()` calls and two `<Link>`s, all with fixed paths. The app uses `BrowserRouter`, not a data router, so `deserializeErrors`/`hydrationData` is never used | Low priority. Upgrade to React Router 7 in a later milestone, or keep navigation targets non-user-controlled |
| **typescript-eslint → minimatch 10 / tailwindcss → sucrase → glob 10** | GHSA-g3hv-75wg-m249 (minimatch), GHSA-3g3m-2fjr-6pw4 (glob) | No: lint and build tooling only | Patterns come from the project's own config files, not untrusted input | Accept for now; re-check when typescript-eslint and Tailwind ship releases on patched versions |

## 5. Milestone 3 changes

Milestone 3 deleted unused shadcn/ui components, the second (Radix) toast system and the TanStack Query provider after an import-graph analysis (see [repository-maintenance.md](repository-maintenance.md#changes-applied-milestone-3-november-2026)). The following 25 packages then had no importers, configuration references or peer requirements and were removed with `npm uninstall`:

| Package(s) | Previously used only by |
|---|---|
| `@radix-ui/react-accordion`, `-alert-dialog`, `-aspect-ratio`, `-checkbox`, `-collapsible`, `-context-menu`, `-hover-card`, `-menubar`, `-navigation-menu`, `-popover`, `-radio-group`, `-select`, `-toggle`, `-toggle-group` | The matching unused `ui/*.tsx` components |
| `@radix-ui/react-toast` | The Radix toast system (replaced by sonner, already used across the app) |
| `@tanstack/react-query` | The unused `QueryClientProvider` |
| `next-themes` | `ui/sonner.tsx`, which now uses the app's own `ThemeProvider` |
| `cmdk`, `embla-carousel-react`, `input-otp`, `react-hook-form`, `react-resizable-panels`, `vaul` | `ui/command`, `ui/carousel`, `ui/input-otp`, `ui/form`, `ui/resizable`, `ui/drawer` |
| `react-day-picker`, `date-fns` | `ui/calendar` (`date-fns` was its peer dependency) |

46 packages were removed from the installed tree. `npm ls --all` is clean and the `npm audit` result is unchanged (none of the removed packages had findings).

Runtime dependencies retained after M3, all imported by application code or by the 17 shadcn/ui components the app renders: `react`, `react-dom`, `react-router-dom`, `react-i18next`, `i18next`, `recharts`, `sonner`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `tailwindcss-animate`, and Radix `avatar`, `dialog` (via `sheet`), `dropdown-menu`, `label`, `progress`, `scroll-area`, `separator`, `slider`, `slot`, `switch`, `tabs`, `tooltip`.

## 6. Milestone 4 changes

Development-only dependencies added for testing (see [testing.md](testing.md#tooling)): `vitest`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`, plus `esbuild` and `@types/node` (`^22.20.5`, Node 22 types) to satisfy optional peer dependencies of the test runner's nested Vite 8 (`esbuild` was raised from `^0.27` to `^0.28.2` in Milestone 5; see §7).

| Decision | Reason |
|---|---|
| Vitest 4.1.12, not 3.2.7 | Vitest 3.2.7 brought `tinypool` < 2.1.2 (2 critical advisories: prototype-pollution gadgets) and two moderate Vitest advisories (fixed in ≥ 4.1.12). With 3.2.7 the audit rose to 20 findings; with 4.1.12 it stays at 15 |
| `@testing-library/jest-dom` 6.9.1, not 6.10.0 | 6.10.0 is deprecated by its maintainers as "an incorrect minor release with breaking changes" |
| `jsdom` 29 | Supports Node `^22.13 \|\| >=24`; jsdom 30/31 require specific newer Node patch releases |

None of these packages is included in the production bundle; the build output was verified byte-identical after the `esbuild` and `@types/node` additions.

## 7. Milestone 5 security review

The audit was re-run in Milestone 5. Since Milestone 4, a new esbuild advisory covered 0.27.3–0.28.0, which included the root `esbuild@0.27.7` added for the test runner, and a non-breaking fix had become available for the `minimatch`/`glob` advisories.

### Fixes applied

| Change | Effect |
|---|---|
| `npm audit fix` (no `--force`), reviewed with `--dry-run` first | Updates within existing ranges: `typescript-eslint` 8.72.2 → 8.73.0 (drops `minimatch`), `sucrase` 3.35.1 (drops the vulnerable `glob`), `@vitejs/plugin-react-swc` 3.7.1 → 3.11.0 with `@swc/core` 1.7.39 → 1.16.22, `lovable-tagger` 1.1.7 → 1.3.5 |
| `esbuild` dev dependency `^0.27.7` → `^0.28.2` | Clears the new esbuild advisory. It is only an optional peer of the test runner's Vite 8, which accepts `^0.27 \|\| ^0.28`; the app's Vite 5 keeps its own nested esbuild 0.21.5 |

Findings: **15 → 4**. `npm ls --all` is clean.

**Verification that the build is unchanged:** the production JavaScript and CSS files had the same content hashes (and sizes) before and after these updates, so the newer SWC compiler produces identical output. Type-check, lint and all 120 tests pass. `npm run build:dev` and `npm run dev` were also started to exercise `lovable-tagger` 1.3.5; both work, and like 1.1.7 it only tags components when Lovable's `LOVABLE_DEV_SERVER` environment variable is set.

### Remaining findings (4)

| Package | Severity | Advisories | Fix | Exposure |
|---|---|---|---|---|
| `vite` 5.4.21 | high | GHSA-4w7w-66w2-5vf9, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-fx2h-pf6j-xcff, and `launch-editor` GHSA-v6wh-96g9-6wx3, GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm (Windows) | Vite 6.4.4+ (major) | Development server only |
| `esbuild` 0.21.5 (inside Vite 5) | moderate | GHSA-67mh-4wv8-2f99 | Vite 6+ (major) | Development server only |
| `react-router`, `react-router-dom` 6.30.6 | moderate | GHSA-wrjc-x8rr-h8h6, GHSA-337j-9hxr-rhxg | React Router 7.18+ (major) | Bundled, but **not reachable**: all navigation targets are fixed paths, there are no `<Link>`s with user input, and no data router is used |

No safe (non-major) fix exists for these. Recommended: upgrade Vite and React Router in a dedicated milestone, together with `@vitejs/plugin-react-swc` and `lovable-tagger`, after confirming whether Lovable is still used.

### Development server host

`vite.config.ts` sets `host: "::"`, so `npm run dev` listens on all network interfaces and the Vite dev-server advisories above are reachable from the local network. This setting comes from the Lovable template and was **left unchanged** because continued Lovable use is unconfirmed. Mitigation without changing the configuration: `npm run dev -- --host 127.0.0.1` restricts the server to the local machine (verified: it then listens only on `127.0.0.1`). If Lovable is no longer used, changing the default to `localhost` is recommended.
