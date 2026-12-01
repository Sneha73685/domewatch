# Repository Maintenance

This document records hygiene changes made to the repository and clean-ups that are **proposed but not yet applied**. Removals are proposed only after verifying that nothing imports or references the item. They still need the project owner's approval because some files may matter for hackathon history or future work.

## Changes applied: Milestone 1 (November 2026)

### Documentation

| Change | Reason |
|---|---|
| Rewrote `README.md` | The previous README described Python files (`src/detector.py`, `camera_stream.py`, `utils.py`), folders (`models/`, `dataset/`, `results/`) and a `requirements.txt` that do not exist. It also contained chat copy-paste artefacts ("yaml / Copy / Edit") and a broken code fence, and asserted an MIT license with no `LICENSE` file |
| Added `docs/architecture.md`, `docs/features-and-status.md`, `docs/setup-and-installation.md`, `docs/project-background.md`, this file | Separate the actual implementation, its status and the project vision |

### Package metadata and dependencies

| Change | Reason |
|---|---|
| `package.json` / `package-lock.json`: `name` changed from `vite_react_shadcn_ts` to `domewatch` | Template name left over from scaffolding |
| `package.json`: declared `"i18next": "^23.2.3"` | Imported directly by `src/i18n/config.ts` and required as a peer dependency by `react-i18next@14.1.0` (`>= 23.2.3`), but it was missing from both `package.json` and `package-lock.json`. The lockfile was regenerated with `npm install` during M1 validation and resolves `i18next@23.16.8` |

### M1 validation results

| Check | Result |
|---|---|
| `npm install` | Succeeded. The only package added to the lockfile was `i18next@23.16.8`; no other versions changed. npm 11 also rewrote dev-dependency flags (`"dev": true` → omitted or `"devOptional"`), which is lockfile-format churn only |
| `npm ls --all` | Clean: no missing, invalid or extraneous packages |
| `npx tsc --noEmit` (app and node configs) | Passes |
| `npm run build` | Passes; warns that the single JS chunk is ~917 kB (pre-existing) |
| `npm run lint` | Fails with 15 errors and 9 warnings, **all pre-existing**: identical results at the previous commit for every file touched in M1 (see [features-and-status.md](features-and-status.md#code-quality)) |
| `npm audit` | 28 reported vulnerabilities (2 low, 8 moderate, 18 high) in the existing dependency tree; not addressed in M1 |

### Source hygiene: unused imports removed

No behaviour changes. Each identifier was verified to have no other reference in its file.

| File | Removed |
|---|---|
| `src/components/auth/OperatorLoginForm.tsx` | `Shield` |
| `src/components/auth/PersonnelLoginForm.tsx` | `Shield` |
| `src/components/dashboard/AlertTimeline.tsx` | `Separator` import |
| `src/components/dashboard/Header.tsx` | `User` |
| `src/components/dashboard/Sidebar.tsx` | `Radio`, `Upload` |
| `src/lib/mongodb.ts` | `MongoClient`, `Db`, `Collection` from `mongodb` (the module is a browser mock and never used them) |
| `src/pages/Alerts.tsx` | `Shield` |
| `src/pages/Dashboard.tsx` | `Database`, `cn` |
| `src/pages/Detection.tsx` | `Shield`; merged the duplicate `lucide-react` import of `Upload` into the main import |
| `src/pages/Operators.tsx` | `Users` |
| `src/pages/Settings.tsx` | `Monitor`, `Users`, `CardFooter` |

### Translation scripts: defects fixed

| File | Fix |
|---|---|
| `bhasini_translate/text_translate.py` | Used the `indictrans2-indic-en-1B` checkpoint (Indic→English only) for a Hindi→Marathi task; switched to `indictrans2-indic-indic-1B`, matching the notebook's Hindi→Marathi cell. The model was never moved to `DEVICE` while the inputs were, which fails on CUDA; the model is now moved to `DEVICE` and put in `eval()` mode |
| `bhasini_translate/text_translate_working.ipynb` | The imports and the `BATCH_SIZE` / `DEVICE` / `quantization` definitions in cell 4 were commented out, so later cells raised `NameError` on a fresh run; uncommented them. Quoted `"transformers>=4.33.2"` in the `pip install` line: unquoted, the shell treated `>` as a redirect, which created a stray file named `4.33.2` (removed in commit `008c83e`) and dropped the version constraint |

### Ignore rules

`.gitignore`: added Python and notebook artefacts (`__pycache__/`, `*.py[cod]`, `.venv/`, `venv/`, `.ipynb_checkpoints/`) now that the repository contains Python code.

## Changes applied: Milestone 2 (November 2026)

Dependency, security and configuration clean-up. Full detail, including every `npm audit` finding, is in [dependency-and-security-audit.md](dependency-and-security-audit.md).

### Dependencies

| Change | Reason |
|---|---|
| Removed `mongodb`, `zod`, `@hookform/resolvers`, `@tailwindcss/typography` | No imports, config references or peer requirements (verified individually) |
| `npm audit fix` (no `--force`) | Semver-compatible security updates inside existing ranges; findings reduced from 28 to 15 |
| `typescript-eslint` `^8.0.1` → `^8.72.2` (same major) | The audit fix raised ESLint to 9.39.5, which crashes typescript-eslint < 8.15; this restores `npm run lint` |
| Deleted `bun.lockb` | npm is the single package manager. The binary lockfile had no entries for `i18next`, `react-i18next` or `mongodb`, so it never matched `package.json`. If the project is still edited in Lovable, Lovable may regenerate it |

### Configuration

| File | Change | Effect |
|---|---|---|
| `tailwind.config.ts` | `require("tailwindcss-animate")` → ES module `import` | Fixes the `@typescript-eslint/no-require-imports` lint error; generated CSS is byte-identical |
| `tailwind.config.ts` | `content` reduced to `./src/**/*.{ts,tsx}`; removed `./pages`, `./components`, `./app` globs | Those directories do not exist (shadcn template defaults); generated CSS is byte-identical |
| `index.html` | Removed Lovable's generic `og:image` / `twitter:image` and the `twitter:site` `@lovable_dev` handle; `twitter:card` → `summary` | Social previews no longer attribute the site to Lovable. The Lovable editor script is unchanged |

### M2 validation results

| Check | Result |
|---|---|
| `npm ls --all` | Clean |
| `npx tsc --noEmit` (app and node configs) | Passes |
| `npm run build` | Passes; CSS 65.95 kB (see the CSS note in [dependency-and-security-audit.md](dependency-and-security-audit.md#3-security-fixes-applied)), JS 916 kB single chunk (pre-existing warning). The Browserslist "data is old" warning no longer appears |
| `npm run lint` | 14 errors, 9 warnings (M1 baseline: 15 errors, 9 warnings). The only difference is the fixed `no-require-imports` error; no new findings |
| `npm audit` | 15 findings (14 moderate, 1 high), none reachable in the production bundle |

### Configuration reviewed and intentionally unchanged

| File | Observation | Why unchanged |
|---|---|---|
| `tsconfig.json` / `tsconfig.app.json` | `baseUrl`/`paths` and the relaxed strictness flags are declared in both | The shadcn CLI reads aliases from the root `tsconfig.json`; strictness is out of scope for M2 |
| `tsconfig.node.json` | `strict: true` for `vite.config.ts` only | Correct as is |
| `eslint.config.js` | Lints only `*.ts`/`*.tsx`; the legacy `.js`/`.jsx` detection client is not linted | Expanding scope would add findings to code scheduled for a later decision |
| `vite.config.ts` | `host: "::"` exposes the dev server on all interfaces (relevant to the open Vite advisories); `lovable-tagger` in development mode | Lovable's template relies on these; change once Lovable use is confirmed |
| `postcss.config.js`, `components.json`, `.gitignore` | Consistent with the project | n/a |
| `package.json` `version` (`0.0.0`) | Template default | Needs a decision on release versioning |

## Changes applied: Milestone 3 (November 2026)

Clean-up and bug fixes in the React application, without visual redesign or new features.

### Removed after dependency analysis

An import graph of `src/` was built from `src/main.tsx` (static imports; no dynamic `import()`, `React.lazy` or string-based component references exist). No reachable file imported any of the files below.

| Removed | Reason |
|---|---|
| 29 shadcn/ui components: the 26 listed in M2 plus `dialog`, `skeleton`, `toggle` | Only imported by each other (`command`→`dialog`, `sidebar`→`skeleton`, `toggle-group`→`toggle`) |
| `components/ui/toast.tsx`, `components/ui/toaster.tsx`, `components/ui/use-toast.ts`, `hooks/use-toast.ts` | Second toast system (Radix). The two pages that used it now use sonner like the rest of the app |
| `hooks/use-mobile.tsx` | Only used by the deleted `ui/sidebar.tsx` |
| `components/DroneDetection.jsx`, `styles/DroneDetection.css`, `services/api.js` | Unrouted legacy detection UI with runtime defects; its API calls now live in `services/api.ts`, used by the routed pages |
| `pages/Index.tsx`, `components/auth/LoginForm.tsx`, `App.css` | Unrouted page, unused component and unimported template stylesheet |
| 25 npm packages (see [dependency-and-security-audit.md](dependency-and-security-audit.md#5-milestone-3-changes)) | No remaining importers once the files above were removed |

`src/vite-env.d.ts` is not imported but was kept: TypeScript loads it for Vite's client and environment types.

### Bugs fixed

| Bug | Fix | Files |
|---|---|---|
| Countermeasures page always showed "Failed to load countermeasures" and fell back to hard-coded data: the mock `find()` was `async`, so `find().toArray()` threw (hidden by `any` types) | Mock `find()` now returns a cursor synchronously, like the MongoDB driver | `src/lib/mongodb.ts` |
| Countermeasures called `toast.error` during render | Moved into an effect on `error` | `src/pages/Countermeasures.tsx` |
| Sidebar linked to `/logs` and `/reports`, which do not exist | Links removed; personnel see the remaining pages | `src/components/dashboard/Sidebar.tsx` |
| Toasts ignored the app theme (`next-themes` provider never mounted) | Toaster reads the app's `ThemeProvider` | `src/components/ui/sonner.tsx` |
| Role applied only on the dashboard; other pages showed the operator view | Single `useUserRole()` hook used by Header, Sidebar, Dashboard, Countermeasures; personnel get a view-only Countermeasures page | `src/hooks/use-user-role.ts` and those components |
| Video detection faked a 4-second analysis and returned the original file | Calls the existing `/predict/video` contract; errors are reported | `src/pages/VideoDetection.tsx` |
| Photo detection posted to a relative URL (no proxy) and downloaded from a hard-coded `/result/image` | Uses the shared client and the returned `result_image_url` | `src/pages/PhotoDetection.tsx`, `src/services/api.ts` |
| Leaving the camera page left the camera on; permission errors were only logged | Tracks stopped on unmount; error toast | `src/pages/CameraDetection.tsx` |
| Object URLs for processed videos were never revoked | Revoked when replaced or on unmount | `src/pages/VideoDetection.tsx` |
| Mock DB `reconnect()` used a stale closure and never reconnected; "Database Connected" toast on every page load | `useCallback`-based connect; success toast removed | `src/context/MongoDBContext.tsx` |
| Upload pages said "Drag and drop" but had no drop handler | Text changed to "Click to upload" | Photo/Video pages |
| Re-selecting the same file after an error did nothing | File input is reset after each selection | Photo/Video pages |

### Honest status messages

| Before | After | Files |
|---|---|---|
| "Secured Connection • 256-bit encrypted"; "All login attempts are logged and monitored" | "Prototype • Demo sign-in"; "Demo sign-in: any values are accepted. Credentials are not verified or stored." | `src/pages/Login.tsx`, `src/components/auth/*` |
| Version "v2.4.0" (badge and page footers) | "Prototype" | `DomeWatchBadge.tsx`, page footers |
| Footers: "All activity is logged", "Settings are synced across all devices", "Analytics data refreshed every 15 minutes", etc. | "… demo data" / "Settings are not saved in this demo" | Dashboard, Detection, Alerts, Analytics, Operators, Settings |
| Toasts claiming actions ran (calibration, RF scan, model download, export, settings saved, password changed, …) | Info toasts stating the feature is not available in this prototype | Detection, Analytics, Settings, Operators, Header |
| Countermeasure toasts: "Comprehensive drone defense system engaged" | "Simulation only: no countermeasure hardware is connected"; page badge "Simulation • No hardware connected" | `src/pages/Countermeasures.tsx` |
| "All analysis happens directly in your browser" | Camera preview only; detection requires the service | `src/pages/Detection.tsx`, `src/pages/CameraDetection.tsx` |
| "Real-time system events / performance metrics" on static data | "Sample … (demo data)" | `AlertTimeline.tsx`, `SystemStatus.tsx` |
| Landing: "99.9% Detection Rate", "Join the leading organizations already protected by DomeWatch" | Figures labelled as design targets; "Explore the DomeWatch operator console prototype" | `src/pages/Landing.tsx` |

### Other changes

| Change | Files |
|---|---|
| Removed the unused TanStack Query provider (no queries anywhere) | `src/App.tsx` |
| Typed the mock database and its context (no `any`); fixed hook dependencies | `src/lib/mongodb.ts`, `src/context/MongoDBContext.tsx` |
| Detection-service URL configurable via `VITE_API_BASE_URL` (typed; documented in `.env.example`); `.env` added to `.gitignore` | `src/services/api.ts`, `src/vite-env.d.ts`, `.env.example`, `.gitignore` |
| Stored theme and role values are validated; storage access errors are handled for the role. (Theme storage errors were not handled until the [acceptance corrections](#changes-applied-acceptance-corrections-november-2026).) | `src/components/ThemeProvider.tsx`, `src/hooks/use-user-role.ts` |
| All application source is now TypeScript (the `.js`/`.jsx` files were removed or converted), so ESLint covers all of it | `src/services/api.ts` |

### M3 validation results

| Check | Result |
|---|---|
| `npm ls --all` | Clean |
| `npx tsc --noEmit` (app and node configs) | Passes |
| `npm run build` | Passes; CSS 34 kB (was 66 kB), JS 875 kB (was 916 kB). Every CSS class removed from the output was confirmed to be unreferenced by the remaining source |
| `npm run lint` | 0 errors, 4 warnings (M2: 14 errors, 9 warnings). Remaining warnings are `react-refresh/only-export-components` (see [features-and-status.md](features-and-status.md#code-quality)) |
| Headless-browser smoke test | All 13 routes of the production build render with no uncaught errors; Countermeasures now loads from the mock store instead of showing the load-failure toast |
| `npm audit` | Unchanged: 15 findings (see [dependency-and-security-audit.md](dependency-and-security-audit.md#42-remaining-findings-15)) |

### Reviewed and intentionally unchanged

| Item | Reason |
|---|---|
| Route protection | Any guard based on the client-side role would be cosmetic; real protection needs authentication, which is out of scope |
| `vite.config.ts` `host: "::"`, Lovable editor script, `lovable-tagger` | Pending confirmation of continued Lovable use |
| Upload size limits | No documented backend limits to align with; MIME-type validation retained |
| Alerts page buttons without actions | Adding behaviour would be a new feature; documented as a known limitation |

## Changes applied: Milestone 4 (November 2026)

Testing and quality engineering. Details of the test suite are in [testing.md](testing.md); bundle findings are in [bundle-analysis.md](bundle-analysis.md).

### Testing infrastructure

| Change | Notes |
|---|---|
| Dev dependencies: `vitest` 4.1, `@vitest/coverage-v8` 4.1, `jsdom` 29, `@testing-library/react` 16, `@testing-library/dom` 10, `@testing-library/user-event` 14, `@testing-library/jest-dom` 6.9 | Vitest 3 was tried first and rejected: it added 2 critical (`tinypool`) and 2 moderate audit findings. `jest-dom` 6.10 is deprecated by its maintainers; 6.9.1 is their recommended 6.x release |
| Dev dependencies: `esbuild@^0.27` (raised to `^0.28.2` in M5), `@types/node@^22.20.5` | Satisfy optional peer dependencies of the test runner's own Vite 8 so `npm ls --all` stays clean. Production build verified byte-identical |
| `vitest.config.ts`, `src/test/setup.ts`, `src/test/render.tsx` | Standalone test config (jsdom, coverage), setup, and a provider-complete render helper |
| Scripts: `test`, `test:watch`, `test:coverage`, `typecheck` | `typecheck` replaces `npx tsc --noEmit`, which checks no files in this repository (root `tsconfig.json` has `"files": []`) |
| `.gitignore`: `coverage` | Coverage reports are not committed |
| `eslint.config.js`: `coverage` added to `ignores` (next to `dist`) | Generated coverage-report JavaScript was being linted after `npm run test:coverage` |
| `tailwind.config.ts`: test files excluded from `content` | A word in a test had generated a `.visible` CSS class |

98 tests in 15 files cover the role helper, theme, API client, file validation, i18n, mock database, login, theme/language controls, Countermeasures, the three detection pages, Dashboard/Sidebar/Header, the Detection page and Settings. `npm audit` is unchanged at 15 findings.

### Bugs found and fixed by the new tests

| Bug | Fix | Files |
|---|---|---|
| Countermeasures flickered on every visit: fallback data rendered, then a loading spinner, then the store data | Fallback data is used only if the store reports an error; otherwise the page stays in its loading state until the store connects | `src/pages/Countermeasures.tsx` |
| A data-store failure produced two identical error notifications (provider and page) | The provider no longer shows a toast (it is mounted on every page); the Countermeasures page reports the failure once | `src/context/MongoDBContext.tsx` |

### Refactoring for testability

| Change | Files |
|---|---|
| Photo/video MIME-type rules moved to a shared module (same accepted types and `accept` attributes) | `src/lib/file-validation.ts`, Photo/Video pages |

### Accessibility

| Issue | Fix | Files |
|---|---|---|
| Icon-only buttons without accessible names (theme toggle, language menu, mobile menu, notifications) | `aria-label`s; the notification count badge is hidden from assistive technology and included in the label | `ThemeLanguageControls.tsx`, `Header.tsx` |
| Login inputs labelled only by placeholders; no autocomplete hints | `aria-label`s; `autocomplete` = `username`, `current-password`, `one-time-code`, `off` | `components/auth/*` |
| Brand areas in Header and Sidebar were clickable `<div>`s (not keyboard reachable) | React Router `<Link>`s to `/dashboard` with a focus-visible ring | `Header.tsx`, `Sidebar.tsx` |
| Upload drop zones were clickable `<div>`s | `role="button"`, `tabIndex`, Enter/Space handling, focus-visible ring, pointer cursor | Photo/Video pages |
| Settings switches had no accessible names; slider thumb unnamed; password label pointed at a non-existent id | `aria-label`s (slider label forwarded to the thumb in `ui/slider.tsx`); label `htmlFor` fixed | `Settings.tsx`, `components/ui/slider.tsx` |
| Password fields outside a `<form>`; API key display was a password input | Password change is a real form (Enter submits) with `current-password`/`new-password`; API key display is a read-only text input | `Settings.tsx` |
| Language menu items not marked with their language | `lang="en" / "hi" / "mr"` | `ThemeLanguageControls.tsx` |
| Header avatar image without `alt` | `alt=""` (the role name is shown next to it) | `Header.tsx` |

Visual design is unchanged apart from focus rings that appear only for keyboard focus and a pointer cursor on the upload areas.

### TypeScript

| Change | Evidence |
|---|---|
| `tsconfig.app.json`: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` enabled | Measured first: 0 errors with each flag. Production build hash identical with `strict` on or off. `noUnusedLocals` replaces the disabled ESLint `no-unused-vars` rule for catching unused imports |
| Root `tsconfig.json`: removed the strictness-off overrides and `allowJs` | They applied to no files and contradicted the real configuration |

### CI

`.github/workflows/ci.yml`: `npm ci` → `npm run typecheck` → `npm run lint` → `npm run test:coverage` → `npm run build`, on Node 22 and 24, with npm caching, read-only permissions and no deployment.

### M4 validation results

| Check | Result |
|---|---|
| `npm ci` (clean reinstall) | Succeeds; 15 audit findings (unchanged) |
| `npm ls --all` | Clean |
| `npm run typecheck` (strict) | Passes |
| `npm run lint` | 0 errors, 4 warnings (unchanged from M3) |
| `npm test` | 98/98 passing; also with 5 shuffled orders, without file parallelism and on repeated runs |
| `npm run test:coverage` | Statements 77.8%, branches 69.7%, functions 67.7%, lines 77.8% |
| `npm run build` | Passes; JS 879 kB (+4 kB from React Router `Link`), CSS 34 kB |

## Changes applied: Milestone 5 (November 2026)

Final performance, frontend, presentation and security polish.

### Performance

| Change | Result | Files |
|---|---|---|
| Analytics route lazy-loaded with a loading indicator and a load-failure recovery message | Initial JavaScript 878.8 kB → 499.8 kB (−43%), gzip 251.1 → 148.0 kB; no build-size warning. Charts verified rendering in headless Chrome | `src/App.tsx`, `src/components/LazyRoute.tsx` |

Details: [bundle-analysis.md](bundle-analysis.md).

### Frontend fixes

| Issue | Fix | Files |
|---|---|---|
| UI language reset to English on every visit | Saved in `localStorage` and restored; only `en`/`hi`/`mr` accepted. `<html lang>` intentionally stays `en` because most text is English | `src/i18n/config.ts` |
| Five Alerts buttons had no action | *Resolve* updates the sample alert locally and says the change is not saved; *Respond*, *Details*, *View Resolved Alerts* and *Export Alert Log* explain that no alert service is connected. Per-alert buttons have distinguishing accessible names | `src/pages/Alerts.tsx` |
| React Router v7 future-flag warnings (18 per test run) | `v7_startTransition` and `v7_relativeSplatPath` enabled in the app and test routers | `src/App.tsx`, `src/test/render.tsx` |
| Mobile navigation dialog had no accessible name (Radix logged an error and a warning when it opened) | Visually hidden `SheetTitle` "Navigation menu"; `aria-describedby={undefined}` | Dashboard, Detection, Alerts, Analytics, Operators, Settings |
| Countermeasures showed a mobile menu button that did nothing (its sidebar is always visible) | Header renders the menu button only when a page provides a menu | `src/components/dashboard/Header.tsx` |

### Presentation

| Change | Files |
|---|---|
| README restructured: introduction, problem, vision, implementation status, screenshots, stack, architecture, getting started, testing, achievements, team, limitations, documentation; CI badge | `README.md` |
| Six screenshots captured from the production build in headless Chrome (real UI, demo data) | `docs/screenshots/*.png` |
| Hackathon details (Maha Hackathon 1.0 theme, Runner-Up, ₹1 lakh; Bharat Shiksha Expo Hackathon winner) and the four-member team with roles | `README.md`, `docs/project-background.md` |

### Security

`npm audit fix` (no `--force`) and `esbuild` `^0.28.2` reduced the audit from 15 to 4 findings with byte-identical production output. Remaining findings need Vite 6+ and React Router 7. The dev-server host (`::`) was left unchanged pending confirmation of Lovable use; `npm run dev -- --host 127.0.0.1` restricts it. Details: [dependency-and-security-audit.md](dependency-and-security-audit.md#7-milestone-5-security-review).

### M5 validation results

| Check | M4 | M5 |
|---|---|---|
| Tests | 98 passing (15 files) | 120 passing (19 files) |
| Statement coverage | 77.8% | 82.9% |
| Initial JavaScript | 878.8 kB | 499.8 kB |
| `npm audit` | 15 findings | 4 findings |
| Lint | 0 errors, 4 warnings | 0 errors, 4 warnings |

## Changes applied: Acceptance corrections (November 2026)

Corrections from the final acceptance review. No redesign, new features or dependency changes.

| Change | Files |
|---|---|
| Repository references use the canonical `Sneha73685/domewatch` (CI badge, clone instructions) | `README.md`, `docs/setup-and-installation.md` |
| Theme storage access is guarded: if `localStorage` cannot be read, the default theme is used; if it cannot be written, switching still works for the current visit. Previously a storage error crashed the whole app, because `ThemeProvider` wraps every page | `src/components/ThemeProvider.tsx` |
| Tests for theme storage read/write failures, and for the whole app rendering with storage unavailable (all three fail without the fix) | `src/components/ThemeProvider.test.tsx`, `src/App.test.tsx` |
| Removed a stale saved `NameError` output from the notebook (left over from before the M1 fix); the cell source is unchanged | `bhasini_translate/text_translate_working.ipynb` |
| Documentation: outdated build-warning troubleshooting entry; theme storage claim; language switching described accurately (no visible translated content); audit link pointed at the current findings; `@types/node` version; React Router reachability note updated for the `<Link>`s added in M4 | `docs/*.md`, `README.md` |

| Check | Result |
|---|---|
| `npm ci` | Succeeds; `package-lock.json` unchanged |
| `npm run lint` | 0 errors, 4 warnings (unchanged) |
| `npm run typecheck` | Passes |
| `npm test` | 123/123 passing (19 files) |
| `npm run build` | Passes; initial JavaScript 499.9 kB, CSS 34.3 kB, no size warning |
| `npm ls --all` | Clean |

## Proposed clean-ups (not yet applied)

### Files

| Item | Evidence | Recommendation |
|---|---|---|
| `public/placeholder.svg` | Used as the avatar image in `Header.tsx` | Keep |
| `public/logo.png` | Referenced by `src/components/Logo.tsx` (project logo); moved from `public/lovable-uploads/` during the YOLOv8 restoration | Keep (done) |

### Dependency follow-ups

| Item | Note |
|---|---|
| `eslint-plugin-react-hooks` | Pinned to a release candidate (`5.1.0-rc-…`); stable 5.2.0 is in range |
| Vite 5 → 6+ and React Router 6 → 7 | Needed to close the remaining audit advisories; see [dependency-and-security-audit.md](dependency-and-security-audit.md#remaining-findings-4) |

### Naming

| Item | Note |
|---|---|
| `bhasini_translate/` | Misspelling of *Bhashini*; the code also uses IndicTrans2 rather than the Bhashini API. Consider renaming (for example to `translation-experiments/`) |

### Lovable scaffolding

Still present (pending confirmation of continued Lovable use): `index.html` loads `https://cdn.gpteng.co/gptengineer.js` (marked "DO NOT REMOVE" for the Lovable editor), and `vite.config.ts` and `package.json` use `lovable-tagger`. If the project is no longer edited in Lovable, remove both and consider binding the dev server to `localhost`. Lovable's social-preview metadata was removed in M2; a DomeWatch-specific preview image can be added later.

### Submodule pointers (resolved)

`Drone-Detection-YOLOv8x`, `bhasini_translate/IndicTrans2` and `bhasini_translate/IndicTransToolkit` were gitlinks without a `.gitmodules` file. Option 2 was applied in M6 of the YOLOv8 restoration (below): the gitlinks were removed and their target commits recorded in [architecture.md](architecture.md#6-removed-submodule-pointers).

## YOLOv8 restoration, M6: repository clean-up and presentation (December 2026)

The YOLOv8 restoration (December 2026) added the FastAPI detection backend and real image, camera and video detection; its documentation is in the README, [architecture.md](architecture.md) and [testing.md](testing.md). M6 cleaned up the repository afterwards, without changing application code or dependencies.

| Change | Reason |
|---|---|
| Removed the three gitlinks above and their empty directories | Broken submodules: no `.gitmodules`, could not be checked out, nothing referenced them |
| Replaced all screenshots with captures of the current build; added image, video and live-camera detection screenshots and the Detection overview; removed the outdated `detection.png` | Old screenshots predated the YOLOv8 restoration and the sidebar change. Detection screenshots show real backend output on DUT Anti-UAV test-split frames, attributed in the README with a licensing note |
| `docs/project-background.md`, `docs/architecture.md`, `docs/features-and-status.md`, `docs/setup-and-installation.md`: removed submodule references; recorded the restoration | Keep the docs consistent with the repository |

Audited and intentionally kept: every file in `public/` is referenced (`robots.txt` by convention); no unused source modules or UI components; dependencies not imported by source (`@types/*`, `@vitest/coverage-v8`, `postcss`, `esbuild`, `@testing-library/dom`) are used implicitly by tooling or documented peer pins; no temporary or cache files are tracked; Lovable tooling kept pending confirmation.
